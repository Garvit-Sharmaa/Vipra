import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { Writable } from 'stream';
import { AccountStatus, Prisma, ProfileStatus, UserRole, WorkStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { MasterDataService } from '../master-data/master-data.service';
import {
  AdminReviewTargetStatus,
  CreateMasterDataDto,
  ListAuditLogsQueryDto,
  ListMembersQueryDto,
  ListUsersQueryDto,
  SearchMembersQueryDto,
  UpdateMasterDataDto,
  UpdateMemberStatusDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

const ALLOWED_ADMIN_TRANSITIONS: Record<ProfileStatus, ProfileStatus[]> = {
  [ProfileStatus.DRAFT]: [],
  [ProfileStatus.SUBMITTED]: [ProfileStatus.VERIFIED, ProfileStatus.NEEDS_UPDATE],
  [ProfileStatus.NEEDS_UPDATE]: [],
  [ProfileStatus.VERIFIED]: [ProfileStatus.NEEDS_UPDATE],
};

const STATS_CACHE_TTL_MS = 30 * 1000; // 30s TTL — shields Postgres from repeated dashboard loads
const CSV_BATCH_SIZE = 1000;

/**
 * Escapes a single CSV cell per RFC-4180 AND guards against Excel/Sheets CSV
 * formula injection (=, +, -, @, tab, CR prefixes).
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

@Injectable()
export class AdminService {
  private statsCache: { expiresAt: number; data: Record<string, unknown> } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly masterDataService?: MasterDataService,
  ) {}

  /**
   * Uses 2 GROUP BY queries (instead of 11 separate COUNT(*) scans) + 30s TTL cache.
   * Scales cleanly to 1,00,000+ members.
   */
  async getStats() {
    if (this.statsCache && this.statsCache.expiresAt > Date.now()) {
      return this.statsCache.data;
    }

    const [statusGroups, workGroups] = await Promise.all([
      this.prisma.member.groupBy({
        by: ['profileStatus'],
        _count: { _all: true },
      }),
      this.prisma.member.groupBy({
        by: ['workStatus'],
        _count: { _all: true },
      }),
    ]);

    const statusMap: Record<ProfileStatus, number> = {
      [ProfileStatus.DRAFT]: 0,
      [ProfileStatus.SUBMITTED]: 0,
      [ProfileStatus.NEEDS_UPDATE]: 0,
      [ProfileStatus.VERIFIED]: 0,
    };
    let totalMembers = 0;
    for (const row of statusGroups) {
      const count = row._count._all;
      statusMap[row.profileStatus] = count;
      totalMembers += count;
    }

    const byWorkStatus: Record<string, number> = Object.fromEntries(
      Object.values(WorkStatus).map((ws) => [ws, 0]),
    );
    for (const row of workGroups) {
      if (row.workStatus) {
        byWorkStatus[row.workStatus] = row._count._all;
      }
    }

    const data = {
      totalMembers,
      pendingReview: statusMap[ProfileStatus.SUBMITTED],
      verified: statusMap[ProfileStatus.VERIFIED],
      needsUpdate: statusMap[ProfileStatus.NEEDS_UPDATE],
      draft: statusMap[ProfileStatus.DRAFT],
      byWorkStatus,
    };

    this.statsCache = {
      expiresAt: Date.now() + STATS_CACHE_TTL_MS,
      data,
    };

    return data;
  }

  invalidateStatsCache() {
    this.statsCache = null;
  }

  async listMembers(query: ListMembersQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.MemberWhereInput = query.status
      ? { profileStatus: query.status }
      : {};

    return this.fetchPaginatedMembers(where, page, pageSize);
  }

  private buildSearchWhere(query: SearchMembersQueryDto): Prisma.MemberWhereInput {
    const andConditions: Prisma.MemberWhereInput[] = [];

    if (query.status) {
      andConditions.push({ profileStatus: query.status });
    }
    if (query.state) {
      andConditions.push({
        state: { name: { contains: query.state.trim(), mode: 'insensitive' } },
      });
    }
    if (query.city) {
      andConditions.push({
        city: { name: { contains: query.city.trim(), mode: 'insensitive' } },
      });
    }
    if (query.community) {
      andConditions.push({
        community: { name: { contains: query.community.trim(), mode: 'insensitive' } },
      });
    }
    if (query.workStatus) {
      andConditions.push({ workStatus: query.workStatus });
    }
    if (query.isOfficeBearer !== undefined) {
      andConditions.push({
        organizations: { some: { isOfficeBearer: query.isOfficeBearer } },
      });
    }
    if (query.q && query.q.trim()) {
      const term = query.q.trim();
      andConditions.push({
        OR: [
          { fullName: { contains: term, mode: 'insensitive' } },
          { memberId: { contains: term, mode: 'insensitive' } },
          { city: { name: { contains: term, mode: 'insensitive' } } },
          { state: { name: { contains: term, mode: 'insensitive' } } },
          { profession: { name: { contains: term, mode: 'insensitive' } } },
        ],
      });
    }

    return andConditions.length > 0 ? { AND: andConditions } : {};
  }

  async searchMembers(query: SearchMembersQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = this.buildSearchWhere(query);

    return this.fetchPaginatedMembers(where, page, pageSize);
  }

  private async fetchPaginatedMembers(
    where: Prisma.MemberWhereInput,
    page: number,
    pageSize: number,
  ) {
    const [rows, total] = await Promise.all([
      this.prisma.member.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
        include: {
          account: { select: { status: true } },
          city: { select: { name: true } },
          state: { select: { name: true } },
          profession: { select: { name: true } },
        },
      }),
      this.prisma.member.count({ where }),
    ]);

    return {
      items: rows.map((m) => ({
        id: m.id,
        memberId: m.memberId,
        fullName: m.fullName,
        profileStatus: m.profileStatus,
        accountStatus: m.account.status,
        city: m.city?.name ?? null,
        state: m.state?.name ?? null,
        profession: m.profession?.name ?? null,
        submittedAt: m.submittedAt,
        createdAt: m.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async getMemberDetail(idOrMemberId: string) {
    const member = await this.prisma.member.findFirst({
      where: {
        OR: [{ id: idOrMemberId }, { memberId: idOrMemberId }],
      },
      include: {
        account: { select: { countryCode: true, phoneNumber: true, status: true } },
        city: { select: { name: true } },
        state: { select: { name: true } },
        community: { select: { name: true } },
        profession: { select: { name: true } },
        organizations: {
          include: { organization: { select: { name: true } } },
        },
        statusHistory: {
          orderBy: { changedAt: 'desc' },
        },
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    return {
      id: member.id,
      memberId: member.memberId,
      fullName: member.fullName,
      profileStatus: member.profileStatus,
      accountStatus: member.account.status,
      city: member.city?.name ?? null,
      state: member.state?.name ?? null,
      profession: member.profession?.name ?? null,
      submittedAt: member.submittedAt,
      createdAt: member.createdAt,
      mobile: `${member.account.countryCode}${member.account.phoneNumber}`,
      email: member.email,
      gender: member.gender,
      community: member.community?.name ?? null,
      workStatus: member.workStatus,
      qualificationId: member.qualificationId,
      organizations: member.organizations.map((org) => ({
        organizationName: org.organization.name,
        role: org.role,
        isOfficeBearer: org.isOfficeBearer,
      })),
      statusHistory: member.statusHistory,
    };
  }

  async updateMemberStatus(
    idOrMemberId: string,
    dto: UpdateMemberStatusDto,
    actorId: string,
  ) {
    const member = await this.prisma.member.findFirst({
      where: {
        OR: [{ id: idOrMemberId }, { memberId: idOrMemberId }],
      },
      select: { id: true, memberId: true, profileStatus: true },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const targetStatus = dto.status as unknown as ProfileStatus;
    const allowedTargets = ALLOWED_ADMIN_TRANSITIONS[member.profileStatus] ?? [];

    if (!allowedTargets.includes(targetStatus)) {
      throw new BadRequestException(
        `Cannot transition profile status from ${member.profileStatus} to ${targetStatus}`,
      );
    }

    if (
      dto.status === AdminReviewTargetStatus.NEEDS_UPDATE &&
      (!dto.reason || !dto.reason.trim())
    ) {
      throw new BadRequestException('Reason is required when requesting an update');
    }

    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedMember = await tx.member.update({
        where: { id: member.id },
        data: {
          profileStatus: targetStatus,
          ...(targetStatus === ProfileStatus.VERIFIED ? { verifiedAt: now } : {}),
        },
      });

      await tx.profileStatusHistory.create({
        data: {
          memberId: member.id,
          fromStatus: member.profileStatus,
          toStatus: targetStatus,
          reason: dto.reason?.trim() ?? null,
          actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'STATUS_CHANGED',
          targetType: 'MEMBER',
          targetId: member.id,
          metadata: {
            memberId: member.memberId,
            fromStatus: member.profileStatus,
            toStatus: targetStatus,
            hasReason: Boolean(dto.reason?.trim()),
          },
        },
      });

      return updatedMember;
    });

    this.invalidateStatsCache();

    return {
      id: updated.id,
      memberId: updated.memberId,
      profileStatus: updated.profileStatus,
      verifiedAt: updated.verifiedAt,
    };
  }

  async exportMembers(query: SearchMembersQueryDto, actorId: string) {
    const result = await this.searchMembers({
      ...query,
      page: 1,
      pageSize: 1000,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'BULK_EXPORT',
        targetType: 'MEMBER',
        targetId: 'BULK',
        metadata: {
          exportedCount: result.items.length,
          statusFilter: query.status ?? null,
          stateFilter: query.state ?? null,
        },
      },
    });

    return {
      exportedAt: new Date().toISOString(),
      count: result.items.length,
      items: result.items,
    };
  }

  /**
   * Cursor-batched streaming CSV export — handles 1,00,000+ members in constant O(1) memory.
   * Uses keyset pagination (`cursor: { id }`) so deep pages never slow down.
   */
  async streamMembersCsv(
    query: SearchMembersQueryDto,
    actorId: string,
    output: Writable,
  ): Promise<{ exportedCount: number }> {
    const where = this.buildSearchWhere(query);
    const header = [
      'Member ID',
      'Full Name',
      'Profile Status',
      'Account Status',
      'City',
      'State',
      'Profession',
      'Work Status',
      'Submitted At',
      'Created At',
    ];
    output.write(header.map(escapeCsvCell).join(',') + '\n');

    let lastId: string | undefined;
    let exportedCount = 0;

    while (true) {
      const batch = await this.prisma.member.findMany({
        where,
        take: CSV_BATCH_SIZE,
        ...(lastId ? { cursor: { id: lastId }, skip: 1 } : {}),
        orderBy: { id: 'asc' },
        include: {
          account: { select: { status: true } },
          city: { select: { name: true } },
          state: { select: { name: true } },
          profession: { select: { name: true } },
        },
      });

      if (batch.length === 0) break;

      for (const m of batch) {
        const line = [
          m.memberId ?? '',
          m.fullName ?? '',
          m.profileStatus,
          m.account.status,
          m.city?.name ?? '',
          m.state?.name ?? '',
          m.profession?.name ?? '',
          m.workStatus ?? '',
          m.submittedAt ? m.submittedAt.toISOString() : '',
          m.createdAt ? m.createdAt.toISOString() : '',
        ]
          .map(escapeCsvCell)
          .join(',');
        output.write(line + '\n');
      }

      exportedCount += batch.length;
      lastId = batch[batch.length - 1].id;

      if (batch.length < CSV_BATCH_SIZE) break;
    }

    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'BULK_EXPORT_CSV',
        targetType: 'MEMBER',
        targetId: 'BULK',
        metadata: {
          exportedCount,
          statusFilter: query.status ?? null,
          stateFilter: query.state ?? null,
        },
      },
    });

    output.end();
    return { exportedCount };
  }

  async listAuditLogs(query: ListAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.AuditLogWhereInput = {};

    if (query.targetId) where.targetId = query.targetId;
    if (query.action) where.action = query.action;

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { occurredAt: 'desc' },
        include: {
          actor: { select: { id: true, role: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async createMasterData(dto: CreateMasterDataDto, actorId: string) {
    const item = await this.prisma.$transaction(async (tx) => {
      const created = await tx.masterDataItem.create({
        data: {
          category: dto.category.trim(),
          name: dto.name.trim(),
          nameHi: dto.nameHi?.trim() ?? null,
          code: dto.code?.trim() ?? null,
          parentId: dto.parentId ?? null,
          sortOrder: dto.sortOrder ?? 0,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'MASTER_DATA_CREATED',
          targetType: 'MASTER_DATA',
          targetId: created.id,
          metadata: { category: created.category, name: created.name },
        },
      });

      return created;
    });

    this.masterDataService?.invalidateCache(item.category);
    return item;
  }

  async updateMasterData(id: string, dto: UpdateMasterDataDto, actorId: string) {
    const existing = await this.prisma.masterDataItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Master data item not found');
    }

    const updatedItem = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.masterDataItem.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.nameHi !== undefined ? { nameHi: dto.nameHi?.trim() ?? null } : {}),
          ...(dto.code !== undefined ? { code: dto.code?.trim() ?? null } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'MASTER_DATA_UPDATED',
          targetType: 'MASTER_DATA',
          targetId: updated.id,
          metadata: { category: updated.category, isActive: updated.isActive },
        },
      });

      return updated;
    });

    this.masterDataService?.invalidateCache(updatedItem.category);
    return updatedItem;
  }

  // ── SUPER_ADMIN Account & Role Governance ─────────────────────────────────

  async listUsers(query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.AccountWhereInput = {};

    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.q?.trim()) {
      const term = query.q.trim();
      where.OR = [
        { phoneNumber: { contains: term } },
        { member: { fullName: { contains: term, mode: 'insensitive' } } },
        { member: { memberId: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [accounts, total] = await Promise.all([
      this.prisma.account.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          countryCode: true,
          phoneNumber: true,
          role: true,
          status: true,
          mobileVerifiedAt: true,
          createdAt: true,
          member: {
            select: {
              id: true,
              memberId: true,
              fullName: true,
              profileStatus: true,
            },
          },
        },
      }),
      this.prisma.account.count({ where }),
    ]);

    return {
      items: accounts.map((a) => ({
        id: a.id,
        mobile: `${a.countryCode}${a.phoneNumber}`,
        role: a.role,
        status: a.status,
        mobileVerifiedAt: a.mobileVerifiedAt,
        createdAt: a.createdAt,
        memberId: a.member?.memberId ?? null,
        fullName: a.member?.fullName ?? null,
        profileStatus: a.member?.profileStatus ?? null,
      })),
      total,
      page,
      pageSize,
    };
  }

  async updateUserRole(accountId: string, dto: UpdateUserRoleDto, actorId: string) {
    if (accountId === actorId && dto.role !== UserRole.SUPER_ADMIN) {
      throw new BadRequestException('You cannot demote your own SUPER_ADMIN account');
    }

    const existing = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { id: true, role: true },
    });
    if (!existing) {
      throw new NotFoundException('Account not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.account.update({
        where: { id: accountId },
        data: { role: dto.role },
        select: { id: true, role: true, status: true },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'USER_ROLE_CHANGED',
          targetType: 'ACCOUNT',
          targetId: accountId,
          metadata: { fromRole: existing.role, toRole: dto.role },
        },
      });

      return updated;
    });
  }

  async updateUserStatus(accountId: string, dto: UpdateUserStatusDto, actorId: string) {
    if (accountId === actorId && dto.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    const existing = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException('Account not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.account.update({
        where: { id: accountId },
        data: { status: dto.status },
        select: { id: true, role: true, status: true },
      });

      // Revoke all active sessions immediately when an account is deactivated
      if (dto.status === AccountStatus.DEACTIVATED) {
        await tx.session.updateMany({
          where: { accountId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'USER_STATUS_CHANGED',
          targetType: 'ACCOUNT',
          targetId: accountId,
          metadata: { fromStatus: existing.status, toStatus: dto.status },
        },
      });

      return updated;
    });
  }
}

