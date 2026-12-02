import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Writable } from 'stream';
import { AccountStatus, ProfileStatus, UserRole, WorkStatus } from '@prisma/client';
import { AdminService, escapeCsvCell } from './admin.service';
import { AdminReviewTargetStatus } from './dto/admin.dto';
import { RolesGuard } from '../auth/guards/roles.guard';

function createMockPrisma() {
  const tx = {
    member: {
      update: vi.fn(),
    },
    profileStatusHistory: {
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    masterDataItem: {
      create: vi.fn(),
      update: vi.fn(),
    },
    account: {
      update: vi.fn(),
    },
    session: {
      updateMany: vi.fn(),
    },
  };

  const prisma = {
    account: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    member: {
      count: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    masterDataItem: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    _tx: tx,
  };

  return prisma;
}

describe('RolesGuard', () => {
  let reflector: Reflector;
  let prisma: ReturnType<typeof createMockPrisma>;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    prisma = createMockPrisma();
    guard = new RolesGuard(reflector, prisma as any);
  });

  const makeContext = (user?: string) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as any;

  it('allows access when no roles metadata is set', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    await expect(guard.canActivate(makeContext('acc-1'))).resolves.toBe(true);
  });

  it('rejects MEMBER role when VERIFIER/ADMIN is required', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([
      UserRole.VERIFIER,
      UserRole.ADMIN,
    ]);
    prisma.account.findUnique.mockResolvedValue({
      role: UserRole.MEMBER,
      status: AccountStatus.ACTIVE,
    });

    await expect(guard.canActivate(makeContext('acc-1'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects deactivated verifier account', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VERIFIER]);
    prisma.account.findUnique.mockResolvedValue({
      role: UserRole.VERIFIER,
      status: AccountStatus.DEACTIVATED,
    });

    await expect(guard.canActivate(makeContext('acc-1'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows active VERIFIER account', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([
      UserRole.VERIFIER,
      UserRole.ADMIN,
    ]);
    prisma.account.findUnique.mockResolvedValue({
      role: UserRole.VERIFIER,
      status: AccountStatus.ACTIVE,
    });

    await expect(guard.canActivate(makeContext('acc-1'))).resolves.toBe(true);
  });
});

describe('AdminService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: AdminService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new AdminService(prisma as any);
  });

  it('throws NotFoundException when member does not exist', async () => {
    prisma.member.findFirst.mockResolvedValue(null);
    await expect(
      service.updateMemberStatus(
        'missing-id',
        { status: AdminReviewTargetStatus.VERIFIED },
        'verifier-1',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('blocks invalid transition from DRAFT to VERIFIED', async () => {
    prisma.member.findFirst.mockResolvedValue({
      id: 'm-1',
      memberId: null,
      profileStatus: ProfileStatus.DRAFT,
    });

    await expect(
      service.updateMemberStatus(
        'm-1',
        { status: AdminReviewTargetStatus.VERIFIED },
        'verifier-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('requires reason when transitioning SUBMITTED -> NEEDS_UPDATE', async () => {
    prisma.member.findFirst.mockResolvedValue({
      id: 'm-1',
      memberId: 'VGF000001',
      profileStatus: ProfileStatus.SUBMITTED,
    });

    await expect(
      service.updateMemberStatus(
        'm-1',
        { status: AdminReviewTargetStatus.NEEDS_UPDATE, reason: '   ' },
        'verifier-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('transitions SUBMITTED -> VERIFIED and records status history + audit log', async () => {
    prisma.member.findFirst.mockResolvedValue({
      id: 'm-1',
      memberId: 'VGF000001',
      profileStatus: ProfileStatus.SUBMITTED,
    });
    prisma._tx.member.update.mockResolvedValue({
      id: 'm-1',
      memberId: 'VGF000001',
      profileStatus: ProfileStatus.VERIFIED,
      verifiedAt: new Date('2026-11-26T12:00:00Z'),
    });

    const result = await service.updateMemberStatus(
      'm-1',
      { status: AdminReviewTargetStatus.VERIFIED },
      'verifier-1',
    );

    expect(result.profileStatus).toBe(ProfileStatus.VERIFIED);
    expect(prisma._tx.profileStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        memberId: 'm-1',
        fromStatus: ProfileStatus.SUBMITTED,
        toStatus: ProfileStatus.VERIFIED,
        actorId: 'verifier-1',
      }),
    });
    expect(prisma._tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 'verifier-1',
        action: 'STATUS_CHANGED',
        targetType: 'MEMBER',
        targetId: 'm-1',
      }),
    });
  });

  it('returns stats counts using 2 GROUP BY queries and serves cached response within TTL', async () => {
    prisma.member.groupBy
      .mockResolvedValueOnce([
        { profileStatus: ProfileStatus.SUBMITTED, _count: { _all: 15 } },
        { profileStatus: ProfileStatus.VERIFIED, _count: { _all: 70 } },
        { profileStatus: ProfileStatus.NEEDS_UPDATE, _count: { _all: 5 } },
        { profileStatus: ProfileStatus.DRAFT, _count: { _all: 10 } },
      ])
      .mockResolvedValueOnce([
        { workStatus: WorkStatus.EMPLOYEE, _count: { _all: 60 } },
        { workStatus: WorkStatus.BUSINESS_OWNER, _count: { _all: 25 } },
      ]);

    const stats = await service.getStats();
    expect(stats).toMatchObject({
      totalMembers: 100,
      pendingReview: 15,
      verified: 70,
      needsUpdate: 5,
      draft: 10,
    });
    expect((stats.byWorkStatus as Record<string, number>)[WorkStatus.EMPLOYEE]).toBe(60);
    expect(prisma.member.groupBy).toHaveBeenCalledTimes(2);

    // Second call hits 30s cache — zero extra DB queries
    await service.getStats();
    expect(prisma.member.groupBy).toHaveBeenCalledTimes(2);
  });

  it('streams cursor-batched CSV with Excel formula-injection protection and writes audit log', async () => {
    prisma.member.findMany.mockResolvedValueOnce([
      {
        id: 'm-1',
        memberId: 'VGF000001',
        fullName: '=CMD("calc")',
        profileStatus: ProfileStatus.VERIFIED,
        account: { status: AccountStatus.ACTIVE },
        city: { name: 'Jaipur' },
        state: { name: 'Rajasthan' },
        profession: { name: 'Engineer' },
        workStatus: WorkStatus.EMPLOYEE,
        submittedAt: new Date('2026-11-26T00:00:00Z'),
        createdAt: new Date('2026-11-25T00:00:00Z'),
      },
    ]);

    const chunks: string[] = [];
    const output = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk.toString());
        cb();
      },
    });

    const result = await service.streamMembersCsv({}, 'admin-1', output);
    const csvText = chunks.join('');

    expect(result.exportedCount).toBe(1);
    expect(csvText).toContain('"Member ID","Full Name"');
    expect(csvText).toContain(`"'=CMD(""calc"")"`);
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: 'admin-1',
          action: 'BULK_EXPORT_CSV',
          metadata: expect.objectContaining({ exportedCount: 1 }),
        }),
      }),
    );
  });

  it('escapes formula injection characters in CSV cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('+919876543210')).toBe(`"'+919876543210"`);
    expect(escapeCsvCell('Normal "Name"')).toBe(`"Normal ""Name"""`);
  });

  it('prevents SUPER_ADMIN from demoting their own account', async () => {
    await expect(
      service.updateUserRole('super-1', { role: UserRole.ADMIN }, 'super-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('promotes a member to VERIFIER and writes an audit log entry', async () => {
    prisma.account.findUnique.mockResolvedValue({ id: 'acc-2', role: UserRole.MEMBER });
    prisma._tx.account.update.mockResolvedValue({
      id: 'acc-2',
      role: UserRole.VERIFIER,
      status: AccountStatus.ACTIVE,
    });

    const res = await service.updateUserRole('acc-2', { role: UserRole.VERIFIER }, 'super-1');
    expect(res.role).toBe(UserRole.VERIFIER);
    expect(prisma._tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: 'super-1',
          action: 'USER_ROLE_CHANGED',
          targetId: 'acc-2',
        }),
      }),
    );
  });

  it('deactivates an account, revokes active sessions, and logs audit entry', async () => {
    prisma.account.findUnique.mockResolvedValue({ id: 'acc-3', status: AccountStatus.ACTIVE });
    prisma._tx.account.update.mockResolvedValue({
      id: 'acc-3',
      role: UserRole.MEMBER,
      status: AccountStatus.DEACTIVATED,
    });

    const res = await service.updateUserStatus(
      'acc-3',
      { status: AccountStatus.DEACTIVATED },
      'super-1',
    );
    expect(res.status).toBe(AccountStatus.DEACTIVATED);
    expect(prisma._tx.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { accountId: 'acc-3', revokedAt: null } }),
    );
    expect(prisma._tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: 'super-1',
          action: 'USER_STATUS_CHANGED',
          targetId: 'acc-3',
        }),
      }),
    );
  });

  it('lists user accounts with role and member summary', async () => {
    prisma.account.findMany.mockResolvedValue([
      {
        id: 'acc-1',
        countryCode: '+91',
        phoneNumber: '9876543210',
        role: UserRole.ADMIN,
        status: AccountStatus.ACTIVE,
        mobileVerifiedAt: new Date(),
        createdAt: new Date(),
        member: { id: 'm-1', memberId: 'VGF000001', fullName: 'Asha', profileStatus: ProfileStatus.VERIFIED },
      },
    ]);
    prisma.account.count.mockResolvedValue(1);

    const res = await service.listUsers({ role: UserRole.ADMIN });
    expect(res.total).toBe(1);
    expect(res.items[0].mobile).toBe('+919876543210');
    expect(res.items[0].memberId).toBe('VGF000001');
  });
});

