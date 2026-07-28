import { Injectable, Logger } from '@nestjs/common';
import { loadEnv } from '../config/env.schema';
import { JobsService } from '../jobs/jobs.service';

export interface Task {
  id: string;
  name: string;
  payload: unknown;
  retryCount: number;
  maxRetries: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);
  private readonly config = loadEnv();
  private tasks: Map<string, Task> = new Map();

  constructor(private readonly jobsService: JobsService) {}

  async createTask(name: string, payload: unknown): Promise<Task> {
    const task: Task = {
      id: crypto.randomUUID(),
      name,
      payload,
      retryCount: 0,
      maxRetries: this.config.MAX_JOB_RETRIES,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.tasks.set(task.id, task);
    this.logger.log(`Task ${task.id} (${name}) created`);

    const job = await this.jobsService.enqueue(`task:${name}`, {
      taskId: task.id,
      payload,
    });

    this.processTask(task, job.id);
    return task;
  }

  private async processTask(task: Task, jobId: string): Promise<void> {
    task.status = 'running';
    task.updatedAt = new Date();

    await this.jobsService.process(jobId, async () => {
      const success = await this.executeTask(task);
      if (!success) {
        throw new Error(`Task ${task.id} execution failed`);
      }
    });

    const updated = this.tasks.get(task.id);
    if (updated && updated.status !== 'completed') {
      if (updated.retryCount < updated.maxRetries) {
        this.logger.warn(`Task ${task.id} failed, retry ${updated.retryCount + 1}/${updated.maxRetries}`);
      } else {
        this.logger.error(`Task ${task.id} failed after ${updated.maxRetries} retries`);
      }
    }
  }

  private async executeTask(task: Task): Promise<boolean> {
    return true;
  }

  async getTask(taskId: string): Promise<Task | undefined> {
    return this.tasks.get(taskId);
  }

  async listTasks(status?: Task['status']): Promise<Task[]> {
    const all = Array.from(this.tasks.values());
    return status ? all.filter(t => t.status === status) : all;
  }

  async retryTask(taskId: string): Promise<Task | null> {
    const task = this.tasks.get(taskId);
    if (!task) return null;

    task.retryCount = 0;
    task.status = 'pending';
    task.error = undefined;
    task.updatedAt = new Date();
    this.tasks.set(taskId, task);

    const job = await this.jobsService.enqueue(`task:${task.name}`, {
      taskId: task.id,
      payload: task.payload,
    });

    this.processTask(task, job.id);
    return task;
  }
}
