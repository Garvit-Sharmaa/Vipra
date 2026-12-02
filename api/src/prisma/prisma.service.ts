import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private pool: Pool;

  constructor() {
    const connectionString =
      process.env.DATABASE_URL ??
      'postgresql://postgres:password@localhost:5432/vipra_connect_dev';

    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    super({ adapter } as any);

    // Store pool reference for cleanup
    (this as any)._pool = pool;
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    await (this as any).$connect();
    this.logger.log('✅ Database connected (Prisma + pg adapter)');
  }

  async onModuleDestroy(): Promise<void> {
    await (this as any).$disconnect();
    await this.pool.end();
    this.logger.log('Database disconnected');
  }
}
