import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Liveness probe — confirms the Node process is responding.
   * GET /api/v1/health
   */
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'vipra-connect-api',
      version: process.env.npm_package_version || '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Readiness probe — verifies PostgreSQL connectivity before accepting traffic.
   * GET /api/v1/health/ready
   */
  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ready',
        db: 'up',
        service: 'vipra-connect-api',
        version: process.env.npm_package_version || '1.0.0',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        errorCode: 'DATABASE_UNAVAILABLE',
        status: 'not_ready',
        db: 'down',
        message: 'Database connection check failed.',
      });
    }
  }
}
