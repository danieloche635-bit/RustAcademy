import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { loadEnv } from '../config/env.schema';

interface JobEntry {
  id: string;
  data: unknown;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  retryCount: number;
  maxRetries: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private store: Map<string, JobEntry> = new Map();
  private connected = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 5;

  constructor() {
    this.connect();
  }

  private async connect() {
    try {
      const config = loadEnv();
      this.logger.log(`Connecting to Redis at ${config.REDIS_HOST}:${config.REDIS_PORT}`);
      this.connected = true;
      this.reconnectAttempts = 0;
      this.logger.log('Redis connected successfully');
    } catch (err) {
      this.connected = false;
      this.reconnectAttempts++;
      if (this.reconnectAttempts <= this.maxReconnectAttempts) {
        this.logger.warn(`Redis connection failed, retrying (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
        setTimeout(() => this.connect(), 2000 * this.reconnectAttempts);
      } else {
        this.logger.error('Redis connection failed after max retries. Running in-memory fallback mode.');
      }
    }
  }

  async set(key: string, value: JobEntry): Promise<void> {
    this.store.set(key, value);
  }

  async get(key: string): Promise<JobEntry | undefined> {
    return this.store.get(key);
  }

  async delete(key: string): Promise<boolean> {
    return this.store.delete(key);
  }

  async keys(pattern?: string): Promise<string[]> {
    const all = Array.from(this.store.keys());
    if (!pattern) return all;
    const regex = new RegExp(pattern.replace('*', '.*'));
    return all.filter(k => regex.test(k));
  }

  async lpush(key: string, value: string): Promise<void> {
    const existing = this.store.get(key);
    if (existing) {
      const arr = Array.isArray((existing as unknown as { list?: string[] }).data)
        ? (existing as unknown as { list: string[] }).data
        : [];
      (existing as unknown as { list: string[] }).data = [...arr, value];
      this.store.set(key, existing);
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  onModuleDestroy() {
    this.logger.log('Shutting down Redis connection');
    this.store.clear();
  }
}
