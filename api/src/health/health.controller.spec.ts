import { describe, it, expect, vi } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns liveness status from check()', () => {
    const prisma = { $queryRaw: vi.fn() } as any;
    const controller = new HealthController(prisma);

    const res = controller.check();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('vipra-connect-api');
  });

  it('returns ready status when PostgreSQL responds to SELECT 1', async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]) } as any;
    const controller = new HealthController(prisma);

    const res = await controller.ready();
    expect(res.status).toBe('ready');
    expect(res.db).toBe('up');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('throws 503 ServiceUnavailableException when database ping fails', async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')) } as any;
    const controller = new HealthController(prisma);

    await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
  });
});
