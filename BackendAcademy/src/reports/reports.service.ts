import { Injectable, Logger } from '@nestjs/common';
import { loadEnv } from '../config/env.schema';
import { JobsService } from '../jobs/jobs.service';
import { SecurityService } from '../security/security.service';
import { NotificationsService } from '../notifications/notifications.service';
import { LoggerService } from '../logging/logger.service';

export enum ReportStatus {
  PENDING = 'pending',
  GENERATING = 'generating',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export interface Report {
  id: string;
  userId: string;
  type: string;
  status: ReportStatus;
  downloadUrl?: string;
  signedUrl?: string;
  expiresAt?: Date;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);
  private readonly config = loadEnv();
  private reports: Map<string, Report> = new Map();

  constructor(
    private readonly jobsService: JobsService,
    private readonly securityService: SecurityService,
    private readonly notificationsService: NotificationsService,
    private readonly loggerService: LoggerService,
  ) {}

  async requestReport(userId: string, type: string): Promise<Report> {
    const report: Report = {
      id: crypto.randomUUID(),
      userId,
      type,
      status: ReportStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.reports.set(report.id, report);
    this.logger.log(`Report ${report.id} (${type}) requested by user ${userId}`);

    await this.jobsService.enqueue(`report:${type}`, {
      reportId: report.id,
      userId,
      type,
    });

    await this.generateReport(report);
    return report;
  }

  private async generateReport(report: Report): Promise<void> {
    report.status = ReportStatus.GENERATING;
    report.updatedAt = new Date();

    try {
      const outputPath = `exports/${report.userId}/${report.id}.zip`;

      report.status = ReportStatus.COMPLETED;
      report.downloadUrl = outputPath;

      const signed = this.securityService.generateSignedUrl(outputPath, report.userId);
      report.signedUrl = signed.url;
      report.expiresAt = signed.expiresAt;
      report.updatedAt = new Date();

      const userEmail = `${report.userId}@example.com`;

      await this.notificationsService.sendExportNotification(
        report.userId,
        userEmail,
        report.type,
        signed.url,
        signed.expiresAt,
      );

      this.logger.log(`Report ${report.id} generated successfully`);
      this.loggerService.log(`Report ${report.id} completed for user ${report.userId}`, ReportsService.name);
    } catch (err) {
      report.status = ReportStatus.FAILED;
      report.error = err instanceof Error ? err.message : String(err);
      report.updatedAt = new Date();
      this.logger.error(`Report ${report.id} generation failed: ${report.error}`);
      this.loggerService.error(
        `Report ${report.id} generation failed`,
        err instanceof Error ? err.stack : undefined,
        ReportsService.name,
      );
    }
  }

  async getReport(reportId: string): Promise<Report | undefined> {
    return this.reports.get(reportId);
  }

  async listReports(userId?: string): Promise<Report[]> {
    const all = Array.from(this.reports.values());
    return userId ? all.filter(r => r.userId === userId) : all;
  }

  async retryFailedReport(reportId: string): Promise<Report | null> {
    const report = this.reports.get(reportId);
    if (!report || report.status !== ReportStatus.FAILED) return null;

    report.status = ReportStatus.PENDING;
    report.error = undefined;
    report.updatedAt = new Date();

    await this.generateReport(report);
    return report;
  }
}
