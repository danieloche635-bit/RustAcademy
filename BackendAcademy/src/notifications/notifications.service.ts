import { Injectable, Logger } from '@nestjs/common';
import { loadEnv } from '../config/env.schema';
import { LoggerService } from '../logging/logger.service';

export interface NotificationPayload {
  to: string;
  subject: string;
  body: string;
  metadata?: Record<string, unknown>;
}

export interface ExportNotification {
  userId: string;
  email: string;
  reportType: string;
  downloadUrl: string;
  expiresAt: Date;
  status: 'pending' | 'sent' | 'failed';
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly config = loadEnv();
  private notifications: Map<string, ExportNotification> = new Map();

  constructor(private readonly loggerService: LoggerService) {}

  async sendExportNotification(
    userId: string,
    email: string,
    reportType: string,
    downloadUrl: string,
    expiresAt: Date,
  ): Promise<string> {
    const notification: ExportNotification = {
      userId,
      email,
      reportType,
      downloadUrl,
      expiresAt,
      status: 'pending',
    };

    const id = crypto.randomUUID();
    this.notifications.set(id, notification);

    try {
      await this.deliver({
        to: email,
        subject: `Your ${reportType} report is ready`,
        body: `Your ${reportType} report has been generated.\n\nDownload URL: ${downloadUrl}\nExpires: ${expiresAt.toISOString()}\n\nThis link will expire in ${this.config.SIGNED_URL_TTL_SECONDS} seconds.`,
        metadata: { userId, reportType, notificationId: id },
      });
      notification.status = 'sent';
      this.logger.log(`Export notification ${id} sent to ${email}`);
      this.loggerService.log(`Export notification sent to ${email} for ${reportType}`, NotificationsService.name);
    } catch (err) {
      notification.status = 'failed';
      this.logger.error(`Failed to send export notification ${id} to ${email}: ${err}`);
      this.loggerService.error(
        `Export notification failed for ${email}`,
        err instanceof Error ? err.stack : undefined,
        NotificationsService.name,
      );
    }

    return id;
  }

  private async deliver(payload: NotificationPayload): Promise<void> {
    const provider = this.config.NOTIFICATION_PROVIDER;

    switch (provider) {
      case 'console':
        this.logger.log(`[${provider.toUpperCase()}] To: ${payload.to}`);
        this.logger.log(`[${provider.toUpperCase()}] Subject: ${payload.subject}`);
        this.logger.log(`[${provider.toUpperCase()}] Body: ${payload.body}`);
        break;
      case 'smtp':
        if (!this.config.NOTIFICATION_API_KEY) {
          throw new Error('SMTP provider requires NOTIFICATION_API_KEY');
        }
        this.logger.log(`[SMTP] Sending email to ${payload.to} via SMTP...`);
        break;
      default:
        this.logger.log(`[${provider.toUpperCase()}] Notification sent to ${payload.to}`);
    }
  }

  async getNotification(id: string): Promise<ExportNotification | undefined> {
    return this.notifications.get(id);
  }

  async listByUser(userId: string): Promise<ExportNotification[]> {
    return Array.from(this.notifications.values()).filter(n => n.userId === userId);
  }

  async retryNotification(id: string): Promise<boolean> {
    const notification = this.notifications.get(id);
    if (!notification || notification.status !== 'failed') return false;

    notification.status = 'pending';
    try {
      await this.deliver({
        to: notification.email,
        subject: `Your ${notification.reportType} report is ready`,
        body: `Your ${notification.reportType} report has been generated.\n\nDownload URL: ${notification.downloadUrl}\nExpires: ${notification.expiresAt.toISOString()}`,
        metadata: { userId: notification.userId, reportType: notification.reportType, notificationId: id },
      });
      notification.status = 'sent';
      return true;
    } catch {
      notification.status = 'failed';
      return false;
    }
  }
}
