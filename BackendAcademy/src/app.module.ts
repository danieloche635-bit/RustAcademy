import { Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserProfileModule } from './users/user-profile.module';
import { UsersModule } from './users/users.module';
import { LoggerService } from './logging/logger.service';
import { RedisService } from './redis/redis.service';
import { MetricsService } from './monitoring/metrics.service';
import { MonitoringService } from './monitoring/monitoring.service';
import { JobsService } from './jobs/jobs.service';
import { TasksService } from './tasks/tasks.service';
import { NotificationsService } from './notifications/notifications.service';
import { SecurityService } from './security/security.service';
import { ReportsService } from './reports/reports.service';

@Module({
  imports: [
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 10,
    }]),
    UserProfileModule,
    UsersModule,
  ],
  providers: [
    AppService,
    LoggerService,
    RedisService,
    MetricsService,
    MonitoringService,
    JobsService,
    TasksService,
    NotificationsService,
    SecurityService,
    ReportsService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  controllers: [AppController],
})
export class AppModule {}
