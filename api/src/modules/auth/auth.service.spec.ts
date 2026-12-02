import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { AccountStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let prisma: any;
  let jwtService: any;
  let configService: any;
  let fakeOtpProvider: any;
  let otpProviderFactory: any;
  let service: AuthService;

  beforeEach(() => {
    prisma = {
      account: {
        findUnique: vi.fn(),
        upsert: vi.fn().mockResolvedValue({
          id: 'acc-1',
          status: AccountStatus.ACTIVE,
          role: UserRole.MEMBER,
        }),
        create: vi.fn(),
        update: vi.fn().mockResolvedValue({
          id: 'acc-1',
          status: AccountStatus.ACTIVE,
          role: UserRole.MEMBER,
        }),
      },
      otpAttempt: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue({ id: 'otp-req-123' }),
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      member: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'mem-1', accountId: 'acc-1' }),
      },
      session: {
        create: vi.fn().mockResolvedValue({ id: 'sess-1' }),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };
    jwtService = {
      sign: vi.fn().mockReturnValue('mock-jwt'),
    };
    configService = {
      get: vi.fn((_k: string, def?: string) => def),
    };
    fakeOtpProvider = {
      sendOtp: vi.fn().mockResolvedValue({ success: true, requestId: 'provider-req' }),
      getDevOtp: vi.fn().mockReturnValue('123456'),
    };
    otpProviderFactory = {
      getProvider: vi.fn().mockReturnValue(fakeOtpProvider),
    };
    service = new AuthService(
      prisma,
      jwtService,
      configService,
      otpProviderFactory,
      fakeOtpProvider,
    );
  });

  it('returns the persisted OtpAttempt id as requestId from requestOtp', async () => {
    const res = await service.requestOtp(
      { countryCode: '+91', phoneNumber: '9876543210' },
      '127.0.0.1',
    );

    expect(res.requestId).toBe('otp-req-123');
    expect(prisma.otpAttempt.create).toHaveBeenCalledTimes(1);
    expect(fakeOtpProvider.sendOtp).toHaveBeenCalledWith('+91', '9876543210', '123456');
  });

  it('generates a random 6-digit OTP and hashes it when using a real provider', async () => {
    const realProvider = {
      sendOtp: vi.fn().mockResolvedValue({ success: true, requestId: 'msg91-req-99' }),
    };
    otpProviderFactory.getProvider.mockReturnValue(realProvider);
    configService.get.mockImplementation((key: string, def?: string) =>
      key === 'OTP_PROVIDER' ? 'MSG91' : def,
    );

    await service.requestOtp({ countryCode: '+91', phoneNumber: '9876543210' }, '10.0.0.42');

    expect(realProvider.sendOtp).toHaveBeenCalledTimes(1);
    const sentOtp = realProvider.sendOtp.mock.calls[0][2] as string;
    expect(sentOtp).toMatch(/^\d{6}$/);

    const savedHash = prisma.otpAttempt.create.mock.calls[0][0].data.otpHash as string;
    expect(await bcrypt.compare(sentOtp, savedHash)).toBe(true);
    expect(prisma.otpAttempt.create.mock.calls[0][0].data.ipAddress).toBe('10.0.0.xxx');
  });

  it('enforces phone OTP rate limit (HTTP 429)', async () => {
    prisma.otpAttempt.count.mockResolvedValueOnce(5);

    await expect(
      service.requestOtp({ countryCode: '+91', phoneNumber: '9876543210' }, '10.0.0.1'),
    ).rejects.toThrow(HttpException);

    try {
      prisma.otpAttempt.count.mockResolvedValueOnce(5);
      await service.requestOtp({ countryCode: '+91', phoneNumber: '9876543210' }, '10.0.0.1');
    } catch (e) {
      expect((e as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }
  });

  it('enforces redacted IP subnet OTP rate limit (HTTP 429)', async () => {
    prisma.otpAttempt.count
      .mockResolvedValueOnce(1) // phone count OK
      .mockResolvedValueOnce(20); // IP subnet count exceeded

    await expect(
      service.requestOtp({ countryCode: '+91', phoneNumber: '9876543210' }, '192.168.1.55'),
    ).rejects.toThrow(HttpException);
  });

  it('queries OtpAttempt by exact requestId during verifyOtp and issues composite refresh token', async () => {
    const otpHash = await bcrypt.hash('123456', 4);
    prisma.otpAttempt.findFirst.mockResolvedValue({
      id: 'otp-req-123',
      accountId: 'acc-1',
      otpHash,
      account: {
        id: 'acc-1',
        status: AccountStatus.ACTIVE,
        role: UserRole.MEMBER,
      },
    });

    const res = await service.verifyOtp({ requestId: 'otp-req-123', otp: '123456' });

    expect(prisma.otpAttempt.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'otp-req-123',
          isUsed: false,
        }),
      }),
    );
    expect(res.accessToken).toBe('mock-jwt');
    expect(res.refreshToken).toMatch(/^sess-1\./);
    expect(res.isNewAccount).toBe(true);
  });

  it('rejects verifyOtp when requestId is not found or expired', async () => {
    prisma.otpAttempt.findFirst.mockResolvedValue(null);

    await expect(
      service.verifyOtp({ requestId: 'wrong-req-id', otp: '123456' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('refreshes tokens in O(1) via sessionId prefix and rotates the old session', async () => {
    const secret = 'super-secret-token-part';
    const hash = await bcrypt.hash(secret, 4);
    prisma.session.findUnique.mockResolvedValue({
      id: 'sess-old',
      accountId: 'acc-1',
      refreshTokenHash: hash,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      account: { id: 'acc-1', status: AccountStatus.ACTIVE },
    });
    prisma.session.create.mockResolvedValue({ id: 'sess-new' });

    const res = await service.refreshToken({ refreshToken: `sess-old.${secret}` });

    expect(prisma.session.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'sess-old' } }),
    );
    expect(prisma.session.findMany).not.toHaveBeenCalled();
    expect(prisma.session.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'sess-old' } }),
    );
    expect(res.refreshToken).toMatch(/^sess-new\./);
  });

  it('rejects refreshToken when session is revoked or secret does not match', async () => {
    const hash = await bcrypt.hash('correct-secret', 4);
    prisma.session.findUnique.mockResolvedValue({
      id: 'sess-old',
      accountId: 'acc-1',
      refreshTokenHash: hash,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.refreshToken({ refreshToken: 'sess-old.wrong-secret' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('revokes all active sessions and logs audit entry on logout', async () => {
    await service.logout('acc-1');

    expect(prisma.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { accountId: 'acc-1', revokedAt: null },
      }),
    );
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: 'acc-1',
          action: 'LOGOUT',
        }),
      }),
    );
  });
});
