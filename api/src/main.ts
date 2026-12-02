import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { validateProductionEnv } from './common/config/env.validation';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { PiiSafeLogger } from './common/logger/pii-safe-logger';

async function bootstrap() {
  // Fail fast in production if secrets, DB URL, CORS, or OTP provider are misconfigured
  validateProductionEnv(process.env);

  const piiSafeLogger = new PiiSafeLogger();
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: piiSafeLogger,
  });

  // ── Reverse Proxy Awareness (Nginx / ALB / Cloudflare) ───────────────────
  // Ensures req.ip resolves the real client IP from the trusted proxy hop only
  if (process.env.TRUST_PROXY !== 'false') {
    app.set('trust proxy', 1);
  }

  // ── Graceful Shutdown (drain in-flight requests + close Prisma cleanly) ──
  app.enableShutdownHooks();

  // ── Security Headers ──────────────────────────────────────────────────────
  app.use(helmet());

  // ── CORS ─────────────────────────────────────────────────────────────────
  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3001')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept-Language', 'X-Correlation-Id'],
  });

  // ── Global API Prefix ─────────────────────────────────────────────────────
  app.setGlobalPrefix('api/v1');

  // ── Global Exception Hygiene (no stack/DB leakage, always includes correlationId) ──
  app.useGlobalFilters(new GlobalExceptionFilter());

  // ── Validation ────────────────────────────────────────────────────────────
  // whitelist: strips unknown fields — prevents client injecting memberId, role, etc.
  // forbidNonWhitelisted: returns error on unknown fields
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const port = parseInt(process.env.PORT || '3000', 10);
  await app.listen(port);

  logger.log(`VIPRA Connect API running on port ${port} (/api/v1)`);
  logger.log(`Liveness: /api/v1/health | Readiness: /api/v1/health/ready`);
  logger.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
}

bootstrap();
