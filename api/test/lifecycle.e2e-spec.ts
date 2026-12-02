import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, ProfileStatus, UserRole } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface InMemoryAccount {
  id: string;
  countryCode: string;
  phoneNumber: string;
  status: AccountStatus;
  role: UserRole;
  mobileVerifiedAt: Date | null;
}

interface InMemoryMember {
  id: string;
  memberId: string | null;
  accountId: string;
  profileStatus: ProfileStatus;
  submittedAt: Date | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  fullName: string | null;
  email: string | null;
  whatsappNumber: string | null;
  cityId: string | null;
  districtId: string | null;
  stateId: string | null;
  countryId: string | null;
  nativePlace: string | null;
  gender: string | null;
  dateOfBirth: Date | null;
  ageGroup: string | null;
  communityId: string | null;
  subCommunityId: string | null;
  qualificationId: string | null;
  fieldOfStudy: string | null;
  professionId: string | null;
  designation: string | null;
  company: string | null;
  industryId: string | null;
  workStatus: string | null;
  yearsOfExperience: number | null;
  skills: string[];
  linkedInUrl: string | null;
  websiteUrl: string | null;
  preferredLanguage: string | null;
  willingnessToContribute: boolean | null;
}

function createInMemoryPrisma() {
  const accounts: InMemoryAccount[] = [
    {
      id: 'acc-member-a',
      countryCode: '+91',
      phoneNumber: '9000000001',
      status: AccountStatus.ACTIVE,
      role: UserRole.MEMBER,
      mobileVerifiedAt: new Date(),
    },
    {
      id: 'acc-member-b',
      countryCode: '+91',
      phoneNumber: '9000000002',
      status: AccountStatus.ACTIVE,
      role: UserRole.MEMBER,
      mobileVerifiedAt: new Date(),
    },
    {
      id: 'acc-verifier',
      countryCode: '+91',
      phoneNumber: '9000000003',
      status: AccountStatus.ACTIVE,
      role: UserRole.VERIFIER,
      mobileVerifiedAt: new Date(),
    },
    {
      id: 'acc-admin',
      countryCode: '+91',
      phoneNumber: '9000000004',
      status: AccountStatus.ACTIVE,
      role: UserRole.ADMIN,
      mobileVerifiedAt: new Date(),
    },
  ];

  const members: InMemoryMember[] = [
    {
      id: 'mem-a',
      memberId: 'VGF000001',
      accountId: 'acc-member-a',
      profileStatus: ProfileStatus.SUBMITTED,
      submittedAt: new Date(),
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      whatsappNumber: null,
      cityId: null,
      districtId: null,
      stateId: null,
      countryId: null,
      nativePlace: 'Jaipur',
      gender: 'MALE',
      dateOfBirth: null,
      ageGroup: '26-35',
      communityId: null,
      subCommunityId: null,
      qualificationId: null,
      fieldOfStudy: 'Engineering',
      professionId: null,
      designation: 'Engineer',
      company: 'Acme',
      industryId: null,
      workStatus: 'EMPLOYEE',
      yearsOfExperience: 5,
      skills: ['TypeScript'],
      linkedInUrl: null,
      websiteUrl: null,
      preferredLanguage: 'en',
      willingnessToContribute: true,
    },
    {
      id: 'mem-b',
      memberId: 'VGF000002',
      accountId: 'acc-member-b',
      profileStatus: ProfileStatus.VERIFIED,
      submittedAt: new Date(),
      verifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      fullName: 'Priya Joshi',
      email: 'priya@example.com',
      whatsappNumber: null,
      cityId: null,
      districtId: null,
      stateId: null,
      countryId: null,
      nativePlace: 'Pune',
      gender: 'FEMALE',
      dateOfBirth: null,
      ageGroup: '26-35',
      communityId: null,
      subCommunityId: null,
      qualificationId: null,
      fieldOfStudy: 'Medicine',
      professionId: null,
      designation: 'Doctor',
      company: 'Clinic',
      industryId: null,
      workStatus: 'SELF_EMPLOYED',
      yearsOfExperience: 7,
      skills: [],
      linkedInUrl: null,
      websiteUrl: null,
      preferredLanguage: 'en',
      willingnessToContribute: true,
    },
  ];

  const statusHistory: Array<{
    id: string;
    memberId: string;
    fromStatus: ProfileStatus | null;
    toStatus: ProfileStatus;
    reason: string | null;
    actorId: string | null;
    changedAt: Date;
  }> = [];

  const auditLogs: Array<{
    id: string;
    actorId: string | null;
    action: string;
    targetType: string;
    targetId: string;
    metadata: unknown;
    occurredAt: Date;
  }> = [];

  const enrichMember = (m: InMemoryMember) => {
    const acc = accounts.find((a) => a.id === m.accountId)!;
    return {
      ...m,
      account: acc,
      city: null,
      district: null,
      state: null,
      country: null,
      community: null,
      subCommunity: null,
      qualification: null,
      profession: null,
      industry: null,
      organizations: [],
      communicationPrefs: [],
      statusHistory: statusHistory.filter((h) => h.memberId === m.id),
    };
  };

  const client: any = {
    account: {
      findUnique: async ({ where }: any) => {
        const acc = accounts.find((a) => a.id === where.id) ?? null;
        return acc;
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const acc = accounts.find((a) => a.id === where.id);
        if (!acc) throw new Error('Account not found');
        return acc;
      },
    },
    member: {
      count: async ({ where }: any = {}) => {
        if (!where || !where.profileStatus) return members.length;
        return members.filter((m) => m.profileStatus === where.profileStatus).length;
      },
      findUnique: async ({ where }: any) => {
        const m = members.find(
          (item) =>
            (where.accountId && item.accountId === where.accountId) ||
            (where.id && item.id === where.id),
        );
        return m ? enrichMember(m) : null;
      },
      findFirst: async ({ where }: any) => {
        if (where?.OR) {
          for (const cond of where.OR) {
            const match = members.find(
              (m) =>
                (cond.id && m.id === cond.id) ||
                (cond.memberId && m.memberId === cond.memberId),
            );
            if (match) return enrichMember(match);
          }
          return null;
        }
        return null;
      },
      findMany: async ({ where }: any = {}) => {
        const filtered = where?.profileStatus
          ? members.filter((m) => m.profileStatus === where.profileStatus)
          : members;
        return filtered.map(enrichMember);
      },
      update: async ({ where, data }: any) => {
        const idx = members.findIndex((m) => m.id === where.id);
        if (idx === -1) throw new Error('Member not found');
        members[idx] = { ...members[idx], ...data, updatedAt: new Date() };
        return members[idx];
      },
    },
    profileStatusHistory: {
      create: async ({ data }: any) => {
        const entry = {
          id: `hist-${statusHistory.length + 1}`,
          memberId: data.memberId,
          fromStatus: data.fromStatus ?? null,
          toStatus: data.toStatus,
          reason: data.reason ?? null,
          actorId: data.actorId ?? null,
          changedAt: new Date(),
        };
        statusHistory.push(entry);
        return entry;
      },
      findMany: async ({ where }: any) =>
        statusHistory.filter((h) => h.memberId === where.memberId),
    },
    auditLog: {
      create: async ({ data }: any) => {
        const entry = {
          id: `audit-${auditLogs.length + 1}`,
          actorId: data.actorId ?? null,
          action: data.action,
          targetType: data.targetType,
          targetId: data.targetId,
          metadata: data.metadata ?? null,
          occurredAt: new Date(),
        };
        auditLogs.push(entry);
        return entry;
      },
      findMany: async () =>
        auditLogs.map((l) => ({
          ...l,
          actor: accounts.find((a) => a.id === l.actorId) ?? null,
        })),
      count: async () => auditLogs.length,
    },
    $transaction: async (cb: (tx: any) => Promise<any>) => cb(client),
  };

  return { client, members, statusHistory, auditLogs };
}

describe('M5 Lifecycle & Authorization (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let db: ReturnType<typeof createInMemoryPrisma>;

  beforeEach(async () => {
    db = createInMemoryPrisma();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(db.client)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    jwtService = moduleFixture.get(JwtService);
  });

  afterEach(async () => {
    await app.close();
  });

  const tokenFor = (accountId: string) =>
    jwtService.sign({ sub: accountId });

  it('enforces RBAC and cross-member isolation', async () => {
    const memberAToken = tokenFor('acc-member-a');
    const memberBToken = tokenFor('acc-member-b');
    const verifierToken = tokenFor('acc-verifier');

    // Member A only gets Member A's profile
    const meA = await request(app.getHttpServer())
      .get('/members/me')
      .set('Authorization', `Bearer ${memberAToken}`)
      .expect(200);
    expect(meA.body.memberId).toBe('VGF000001');
    expect(meA.body.identity.fullName).toBe('Aarav Sharma');

    // Member B only gets Member B's profile
    const meB = await request(app.getHttpServer())
      .get('/members/me')
      .set('Authorization', `Bearer ${memberBToken}`)
      .expect(200);
    expect(meB.body.memberId).toBe('VGF000002');
    expect(meB.body.identity.fullName).toBe('Priya Joshi');

    // Regular MEMBER cannot access admin endpoints
    await request(app.getHttpServer())
      .get('/admin/members')
      .set('Authorization', `Bearer ${memberAToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/admin/stats')
      .set('Authorization', `Bearer ${memberAToken}`)
      .expect(403);

    // VERIFIER can access review queue, but NOT admin-only audit-logs or export
    await request(app.getHttpServer())
      .get('/admin/members?status=SUBMITTED')
      .set('Authorization', `Bearer ${verifierToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/admin/audit-logs')
      .set('Authorization', `Bearer ${verifierToken}`)
      .expect(403);
  });

  it('runs full correction & verification lifecycle: SUBMITTED -> NEEDS_UPDATE -> SUBMITTED -> VERIFIED', async () => {
    const memberAToken = tokenFor('acc-member-a');
    const verifierToken = tokenFor('acc-verifier');
    const adminToken = tokenFor('acc-admin');

    // 1. Verifier requests update with reason
    await request(app.getHttpServer())
      .patch('/admin/members/mem-a/status')
      .set('Authorization', `Bearer ${verifierToken}`)
      .send({ status: 'NEEDS_UPDATE', reason: 'Please clarify native place' })
      .expect(200);

    // 2. Member A sees NEEDS_UPDATE + status history
    const afterReject = await request(app.getHttpServer())
      .get('/members/me')
      .set('Authorization', `Bearer ${memberAToken}`)
      .expect(200);
    expect(afterReject.body.profileStatus).toBe('NEEDS_UPDATE');

    const history = await request(app.getHttpServer())
      .get('/members/me/status-history')
      .set('Authorization', `Bearer ${memberAToken}`)
      .expect(200);
    expect(history.body.entries).toHaveLength(1);
    expect(history.body.entries[0].reason).toBe('Please clarify native place');

    // 3. Simulate member re-submitting after correction
    db.members[0].profileStatus = ProfileStatus.SUBMITTED;

    // 4. Verifier marks VERIFIED
    const verifiedRes = await request(app.getHttpServer())
      .patch('/admin/members/mem-a/status')
      .set('Authorization', `Bearer ${verifierToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);
    expect(verifiedRes.body.profileStatus).toBe('VERIFIED');

    // 5. Member A sees VERIFIED
    const meFinal = await request(app.getHttpServer())
      .get('/members/me')
      .set('Authorization', `Bearer ${memberAToken}`)
      .expect(200);
    expect(meFinal.body.profileStatus).toBe('VERIFIED');

    // 6. Admin can inspect audit logs for both transitions
    const auditRes = await request(app.getHttpServer())
      .get('/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(auditRes.body.total).toBe(2);
    expect(auditRes.body.items[0].action).toBe('STATUS_CHANGED');
  });

  it('rejects client tamper attempts to inject memberId, role, or profileStatus and returns x-correlation-id', async () => {
    const memberAToken = tokenFor('acc-member-a');

    const tamperRes = await request(app.getHttpServer())
      .put('/members/me/draft')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        fullName: 'Tamper Test',
        memberId: 'VGF999999',
        role: 'SUPER_ADMIN',
        profileStatus: 'VERIFIED',
      })
      .expect(400);

    expect(tamperRes.headers['x-correlation-id']).toBeTruthy();
  });
});
