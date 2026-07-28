import { Injectable } from '@nestjs/common';
import { LoggerService } from '../logging/logger.service';

export interface DeadLetterRecord {
  jobId: string;
  jobType: string;
  payload: unknown;
  error: string;
  failedAt: Date;
  retryCount: number;
  originalQueue: string;
}

@Injectable()
export class MonitoringService {
  private deadLetterQueue: DeadLetterRecord[] = [];

  constructor(private readonly logger: LoggerService) {}

  recordDeadLetter(record: DeadLetterRecord) {
    this.deadLetterQueue.push(record);
    this.logger.warn(
      `Job ${record.jobId} (${record.jobType}) sent to DLQ after ${record.retryCount} retries`,
    );
  }

  getDeadLetterQueue(): DeadLetterRecord[] {
    return [...this.deadLetterQueue];
  }

  getDeadLetterCount(): number {
    return this.deadLetterQueue.length;
  }

  replayJob(jobId: string): DeadLetterRecord | null {
    const index = this.deadLetterQueue.findIndex(r => r.jobId === jobId);
    if (index === -1) return null;
    const record = this.deadLetterQueue[index];
    this.deadLetterQueue.splice(index, 1);
    this.logger.log(`Job ${jobId} replayed from DLQ`);
    return record;
  }

  purgeDeadLetterQueue(): number {
    const count = this.deadLetterQueue.length;
    this.deadLetterQueue = [];
    this.logger.log(`DLQ purged: ${count} records removed`);
    return count;
  }
}
