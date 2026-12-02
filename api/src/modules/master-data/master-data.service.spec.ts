import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MasterDataService } from './master-data.service';

describe('MasterDataService (TTL cache & allowlist)', () => {
  let prisma: any;
  let service: MasterDataService;

  beforeEach(() => {
    prisma = {
      masterDataItem: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'st-1', name: 'Rajasthan', nameHi: 'राजस्थान', code: 'RJ', parentId: 'in-1' },
        ]),
      },
    };
    service = new MasterDataService(prisma);
  });

  it('allows countries category and caches repeated requests', async () => {
    const first = await service.getMasterData('countries', 'en');
    const second = await service.getMasterData('countries', 'en');

    expect(first.items).toHaveLength(1);
    expect(second).toEqual(first);
    expect(prisma.masterDataItem.findMany).toHaveBeenCalledTimes(1);
  });

  it('serves Hindi labels when locale is hi and supports cache invalidation', async () => {
    const hi = await service.getMasterData('states', 'hi');
    expect(hi.items[0].name).toBe('राजस्थान');
    expect(prisma.masterDataItem.findMany).toHaveBeenCalledTimes(1);

    service.invalidateCache('states');
    await service.getMasterData('states', 'hi');
    expect(prisma.masterDataItem.findMany).toHaveBeenCalledTimes(2);
  });

  it('returns empty items for non-allowlisted categories without hitting DB', async () => {
    const res = await service.getMasterData('users; DROP TABLE members;', 'en');
    expect(res.items).toEqual([]);
    expect(prisma.masterDataItem.findMany).not.toHaveBeenCalled();
  });
});
