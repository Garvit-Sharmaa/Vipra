import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

import { PrismaModule } from './prisma/prisma.module';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { AuthModule } from './modules/auth/auth.module';
import { MembersModule } from './modules/members/members.module';
import { MasterDataModule } from './modules/master-data/master-data.module';
import { AttributionModule } from './modules/attribution/attribution.module';
import { AdminModule } from './modules/admin/admin.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    // Config — loads .env
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),

    // Global rate limiter — 60 requests per 60 seconds by default
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.THROTTLE_TTL || '60') * 1000,
        limit: parseInt(process.env.THROTTLE_LIMIT || '60'),
      },
    ]),

    // Database
    PrismaModule,

    // Feature modules
    AuthModule,
    MembersModule,
    MasterDataModule,
    AttributionModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    // Apply throttling globally
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
