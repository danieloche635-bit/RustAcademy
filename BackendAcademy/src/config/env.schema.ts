export interface EnvConfig {
  NODE_ENV: string;
  PORT: number;
  MAX_JOB_RETRIES: number;
  JOB_RETRY_DELAY_MS: number;
  DLQ_TTL_SECONDS: number;
  EXPORT_NOTIFICATION_ENABLED: boolean;
  EXPORT_RETRY_MAX: number;
  EXPORT_RETRY_DELAY_MS: number;
  SIGNED_URL_SECRET: string;
  SIGNED_URL_TTL_SECONDS: number;
  NOTIFICATION_PROVIDER: string;
  NOTIFICATION_API_KEY: string;
  REDIS_HOST: string;
  REDIS_PORT: number;
}

export function loadEnv(): EnvConfig {
  return {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: parseInt(process.env.PORT || '3000', 10),
    MAX_JOB_RETRIES: parseInt(process.env.MAX_JOB_RETRIES || '3', 10),
    JOB_RETRY_DELAY_MS: parseInt(process.env.JOB_RETRY_DELAY_MS || '5000', 10),
    DLQ_TTL_SECONDS: parseInt(process.env.DLQ_TTL_SECONDS || '604800', 10),
    EXPORT_NOTIFICATION_ENABLED: process.env.EXPORT_NOTIFICATION_ENABLED !== 'false',
    EXPORT_RETRY_MAX: parseInt(process.env.EXPORT_RETRY_MAX || '3', 10),
    EXPORT_RETRY_DELAY_MS: parseInt(process.env.EXPORT_RETRY_DELAY_MS || '10000', 10),
    SIGNED_URL_SECRET: process.env.SIGNED_URL_SECRET || 'default-secret-change-in-production',
    SIGNED_URL_TTL_SECONDS: parseInt(process.env.SIGNED_URL_TTL_SECONDS || '3600', 10),
    NOTIFICATION_PROVIDER: process.env.NOTIFICATION_PROVIDER || 'console',
    NOTIFICATION_API_KEY: process.env.NOTIFICATION_API_KEY || '',
    REDIS_HOST: process.env.REDIS_HOST || 'localhost',
    REDIS_PORT: parseInt(process.env.REDIS_PORT || '6379', 10),
  };
}
