import { Injectable } from '@nestjs/common';

interface JobMetrics {
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  retriedJobs: number;
  dlqCount: number;
  averageRetriesPerJob: number;
}

@Injectable()
export class MetricsService {
  private jobCount = 0;
  private completedCount = 0;
  private failedCount = 0;
  private retriedCount = 0;
  private dlqCount = 0;
  private totalRetriesAccumulated = 0;

  incrementJobs() {
    this.jobCount++;
  }

  incrementCompleted() {
    this.completedCount++;
  }

  incrementFailed() {
    this.failedCount++;
  }

  incrementRetried() {
    this.retriedCount++;
    this.totalRetriesAccumulated++;
  }

  incrementDlq() {
    this.dlqCount++;
  }

  getMetrics(): JobMetrics {
    return {
      totalJobs: this.jobCount,
      completedJobs: this.completedCount,
      failedJobs: this.failedCount,
      retriedJobs: this.retriedCount,
      dlqCount: this.dlqCount,
      averageRetriesPerJob: this.jobCount > 0
        ? this.totalRetriesAccumulated / this.jobCount
        : 0,
    };
  }

  reset() {
    this.jobCount = 0;
    this.completedCount = 0;
    this.failedCount = 0;
    this.retriedCount = 0;
    this.dlqCount = 0;
    this.totalRetriesAccumulated = 0;
  }
}
