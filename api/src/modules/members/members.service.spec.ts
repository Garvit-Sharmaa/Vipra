import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ProfileStatus } from '@prisma/client';
import { MembersService } from './members.service';

describe('MembersService (M3/M4 Registration & Member ID)', () => {
  let prisma: any;
  let service: MembersService;

  beforeEach(() => {
    const tx = {
      memberIdSequence: {
        create: vi.fn().mockResolvedValue({ id: 42 }),
      },
      member: {
        update: vi.fn().mockImplementation(async ({ data }: any) => ({
          id: 'mem-1',
          memberId: data.memberId ?? 'VGF000042',
          profileStatus: data.profileStatus ?? ProfileStatus.SUBMITTED,
          submittedAt: new Date(),
        })),
      },
      consentRecord: {
        create: vi.fn(),
        createMany: vi.fn(),
      },
      profileStatusHistory: {
        create: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };

    prisma = {
      member: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      account: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'acc-1',
          countryCode: '+91',
          phoneNumber: '9876543210',
        }),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
      _tx: tx,
    };

    service = new MembersService(prisma);
  });

  it('blocks saveDraft when profile is already VERIFIED', async () => {
    prisma.member.findUnique.mockResolvedValue({
      id: 'mem-1',
      accountId: 'acc-1',
      profileStatus: ProfileStatus.VERIFIED,
    });

    await expect(
      service.saveDraft('acc-1', { fullName: 'Test' } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects submitProfile when mandatory fields are missing', async () => {
    prisma.member.findUnique.mockResolvedValue({
      id: 'mem-1',
      accountId: 'acc-1',
      profileStatus: ProfileStatus.DRAFT,
      fullName: null,
      cityId: null,
      stateId: null,
      countryId: null,
      professionId: null,
      workStatus: null,
    });

    await expect(
      service.submitProfile('acc-1', {
        consentGiven: true,
        consentVersion: '1.0',
      } as any),
    ).rejects.toThrow(BadRequestException);
  });

  it('generates unique VGF Member ID in transaction on valid submitProfile', async () => {
    prisma.member.findUnique.mockResolvedValue({
      id: 'mem-1',
      memberId: null,
      accountId: 'acc-1',
      profileStatus: ProfileStatus.DRAFT,
      fullName: 'Aarav Sharma',
      cityId: 'city-1',
      stateId: 'state-1',
      countryId: 'country-1',
      professionId: 'prof-1',
      workStatus: 'EMPLOYEE',
    });

    const result = await service.submitProfile('acc-1', {
      consentGiven: true,
      consentVersion: '1.0',
    } as any);

    expect(result.memberId).toBe('VGF000042');
    expect(result.profileStatus).toBe(ProfileStatus.SUBMITTED);
    expect(prisma._tx.memberIdSequence.create).toHaveBeenCalledTimes(1);
    expect(prisma._tx.consentRecord.create).toHaveBeenCalledTimes(1);
    expect(prisma._tx.auditLog.create).toHaveBeenCalledTimes(1);
  });
});
