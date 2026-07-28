import { Injectable, Logger } from '@nestjs/common';
import { loadEnv } from '../config/env.schema';
import { RedisService } from '../redis/redis.service';
import { MetricsService } from '../monitoring/metrics.service';
import { MonitoringService } from '../monitoring/monitoring.service';
import { LoggerService } from '../logging/logger.service';

export interface Job {
  id: string;
  type: string;
  data: unknown;
  retryCount: number;
  maxRetries: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'dlq';
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);
  private readonly config = loadEnv();
  private jobs: Map<string, Job> = new Map();

  constructor(
    private readonly redisService: RedisService,
    private readonly metricsService: MetricsService,
    private readonly monitoringService: MonitoringService,
    private readonly loggerService: LoggerService,
  ) {}

  async enqueue(type: string, data: unknown): Promise<Job> {
    const job: Job = {
      id: crypto.randomUUID(),
      type,
      data,
      retryCount: 0,
      maxRetries: this.config.MAX_JOB_RETRIES,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.jobs.set(job.id, job);
    await this.redisService.set(job.id, {
      id: job.id,
      data: job.data,
      status: 'pending',
      retryCount: 0,
      maxRetries: job.maxRetries,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    });
    this.metricsService.incrementJobs();
    this.logger.log(`Job ${job.id} (${type}) enqueued`);
    this.loggerService.log(`Job ${job.id} (${type}) enqueued`, JobsService.name);
    return job;
  }

  async process(jobId: string, processor: (job: Job) => Promise<void>): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    if (job.retryCount >= job.maxRetries) {
      job.status = 'dlq';
      job.updatedAt = new Date();
      this.metricsService.incrementDlq();
      this.monitoringService.recordDeadLetter({
        jobId: job.id,
        jobType: job.type,
        payload: job.data,
        error: job.error || 'Max retries exceeded',
        failedAt: new Date(),
        retryCount: job.retryCount,
        originalQueue: 'jobs',
      });
      this.logger.warn(`Job ${jobId} sent to DLQ after ${job.retryCount} retries`);
      return;
    }

    job.status = 'processing';
    job.updatedAt = new Date();

    try {
      await processor(job);
      job.status = 'completed';
      job.updatedAt = new Date();
      this.metricsService.incrementCompleted();
      this.logger.log(`Job ${jobId} completed successfully`);
    } catch (err) {
      job.retryCount++;
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : String(err);
      job.updatedAt = new Date();
      this.metricsService.incrementFailed();

      if (job.retryCount < job.maxRetries) {
        this.metricsService.incrementRetried();
        this.logger.warn(
          `Job ${jobId} failed (${job.retryCount}/${job.maxRetries}), retrying in ${this.config.JOB_RETRY_DELAY_MS}ms`,
        );
        await this.retryLater(job);
      } else {
        job.status = 'dlq';
        this.metricsService.incrementDlq();
        this.monitoringService.recordDeadLetter({
          jobId: job.id,
          jobType: job.type,
          payload: job.data,
          error: job.error,
          failedAt: new Date(),
          retryCount: job.retryCount,
          originalQueue: 'jobs',
        });
        this.logger.error(`Job ${jobId} exhausted retries, sent to DLQ`);
      }
    }
  }

  private async retryLater(job: Job): Promise<void> {
    return new Promise(resolve => {
      setTimeout(async () => {
        job.status = 'pending';
        job.updatedAt = new Date();
        this.jobs.set(job.id, job);
        resolve();
      }, this.config.JOB_RETRY_DELAY_MS);
    });
  }

  async getJob(jobId: string): Promise<Job | undefined> {
    return this.jobs.get(jobId);
  }

  async listJobs(status?: Job['status']): Promise<Job[]> {
    const all = Array.from(this.jobs.values());
    return status ? all.filter(j => j.status === status) : all;
  }

  async getDlqJobs(): Promise<Job[]> {
    return this.listJobs('dlq');
  }
}
