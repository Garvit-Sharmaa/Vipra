import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpProviderFactory, FakeOtpProvider } from './otp/otp.provider';
import { RequestOtpDto, VerifyOtpDto, RefreshTokenDto } from './dto/auth.dto';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly otpProviderFactory: OtpProviderFactory,
    private readonly fakeOtpProvider: FakeOtpProvider,
  ) {}

  // ─── OTP Request ─────────────────────────────────────────────────────────

  async requestOtp(dto: RequestOtpDto, ipAddress?: string) {
    const { countryCode, phoneNumber } = dto;
    const redactedIp = ipAddress ? this.redactIp(ipAddress) : undefined;

    // Rate limiting check (server-side — phone + redacted IP)
    await this.checkOtpRateLimit(phoneNumber, redactedIp);

    // Get or create account
    const account = await this.prisma.account.upsert({
      where: { countryCode_phoneNumber: { countryCode, phoneNumber } },
      update: {},
      create: { countryCode, phoneNumber },
    });

    // Generate cryptographically secure 6-digit OTP (or dev fixed OTP in FAKE mode)
    const providerName = (this.configService.get('OTP_PROVIDER', 'FAKE') || 'FAKE').toUpperCase();
    const otpValue =
      providerName === 'FAKE'
        ? this.fakeOtpProvider.getDevOtp()
        : String(randomInt(100000, 1000000));

    // Send OTP through the configured provider
    const provider = this.otpProviderFactory.getProvider();
    const sendResult = await provider.sendOtp(countryCode, phoneNumber, otpValue);

    if (!sendResult.success) {
      throw new BadRequestException({
        errorCode: 'OTP_SEND_FAILED',
        message: 'Unable to send verification code. Please try again.',
        correlationId: uuidv4(),
      });
    }

    const otpHash = await bcrypt.hash(otpValue, BCRYPT_ROUNDS);
    const expiresInMinutes = parseInt(this.configService.get('OTP_EXPIRE_MINUTES', '5'));
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    // Store the OTP attempt (never store plaintext OTP)
    const createdAttempt = await this.prisma.otpAttempt.create({
      data: {
        accountId: account.id,
        phoneNumber,
        ipAddress: redactedIp ?? null,
        otpHash,
        expiresAt,
      },
    });

    const resendCooldown = parseInt(this.configService.get('OTP_RESEND_COOLDOWN_SECONDS', '30'));

    return {
      requestId: createdAttempt.id,
      expiresInSeconds: expiresInMinutes * 60,
      resendAfterSeconds: resendCooldown,
    };
  }

  // ─── OTP Verify ──────────────────────────────────────────────────────────

  async verifyOtp(dto: VerifyOtpDto) {
    const { requestId, otp } = dto;

    const attempt = await this.prisma.otpAttempt.findFirst({
      where: {
        id: requestId,
        isUsed: false,
        expiresAt: { gte: new Date() },
      },
      include: { account: true },
    });

    // Generic error — never reveal whether phone exists or OTP was wrong specifically
    const genericError = new UnauthorizedException({
      errorCode: 'OTP_INVALID',
      message: 'Verification failed. Please check the code and try again.',
      correlationId: uuidv4(),
    });

    if (!attempt) throw genericError;

    const maxAttempts = parseInt(this.configService.get('OTP_MAX_ATTEMPTS', '5'));
    const attemptCount = await this.prisma.otpAttempt.count({
      where: {
        accountId: attempt.accountId,
        requestedAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
        failedAt: { not: null },
      },
    });
    if (attemptCount >= maxAttempts) {
      throw new HttpException(
        {
          errorCode: 'OTP_MAX_ATTEMPTS_EXCEEDED',
          message: 'Too many attempts. Please request a new code.',
          correlationId: uuidv4(),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const isValid = await bcrypt.compare(otp, attempt.otpHash);
    if (!isValid) {
      await this.prisma.otpAttempt.update({
        where: { id: attempt.id },
        data: { failedAt: new Date() },
      });
      throw genericError;
    }

    // Mark OTP as used (single-use enforcement)
    await this.prisma.otpAttempt.update({
      where: { id: attempt.id },
      data: { isUsed: true, verifiedAt: new Date() },
    });

    // Mark account as mobile-verified
    const account = await this.prisma.account.update({
      where: { id: attempt.accountId! },
      data: { mobileVerifiedAt: new Date() },
    });

    // Check if this is a new account (no member record yet)
    const member = await this.prisma.member.findUnique({
      where: { accountId: account.id },
    });
    const isNewAccount = !member;

    if (isNewAccount) {
      // Create the member record (in DRAFT status)
      await this.prisma.member.create({
        data: { accountId: account.id },
      });
    }

    // Issue tokens
    return this.issueTokens(account.id, isNewAccount);
  }

  // ─── Token Refresh ────────────────────────────────────────────────────────

  async refreshToken(dto: RefreshTokenDto) {
    const { refreshToken } = dto;
    const now = new Date();
    let validSession: { id: string; accountId: string; refreshTokenHash: string } | null = null;

    // O(1) indexed lookup when refresh token carries "<sessionId>.<secret>" format
    const dotIndex = refreshToken.indexOf('.');
    if (dotIndex > 0) {
      const sessionId = refreshToken.slice(0, dotIndex);
      const secret = refreshToken.slice(dotIndex + 1);
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
        include: { account: true },
      });

      if (
        session &&
        session.revokedAt === null &&
        session.expiresAt >= now &&
        (await bcrypt.compare(secret, session.refreshTokenHash))
      ) {
        validSession = session;
      }
    } else {
      // Backward-compatible fallback for legacy unprefixed refresh tokens
      const sessions = await this.prisma.session.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gte: now },
        },
        include: { account: true },
      });

      for (const session of sessions) {
        if (await bcrypt.compare(refreshToken, session.refreshTokenHash)) {
          validSession = session;
          break;
        }
      }
    }

    if (!validSession) {
      throw new UnauthorizedException({
        errorCode: 'REFRESH_TOKEN_INVALID',
        message: 'Session expired. Please sign in again.',
        correlationId: uuidv4(),
      });
    }

    // Revoke old session (token rotation — prevents replay)
    await this.prisma.session.update({
      where: { id: validSession.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(validSession.accountId, false);
  }

  // ─── Logout ───────────────────────────────────────────────────────────────

  async logout(accountId: string) {
    // Revoke all active sessions for this account
    await this.prisma.session.updateMany({
      where: { accountId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: accountId,
        action: 'LOGOUT',
        targetType: 'ACCOUNT',
        targetId: accountId,
      },
    });
  }

  // ─── Internal Helpers ────────────────────────────────────────────────────

  private async issueTokens(accountId: string, isNewAccount: boolean) {
    const accessPayload = { sub: accountId };
    const accessToken = this.jwtService.sign(accessPayload, {
      secret: this.configService.get('JWT_ACCESS_SECRET'),
      expiresIn: this.configService.get('JWT_ACCESS_EXPIRES_IN', '15m'),
    });

    const rawSecret = uuidv4() + '-' + uuidv4(); // opaque, high-entropy
    const refreshTokenHash = await bcrypt.hash(rawSecret, BCRYPT_ROUNDS);

    const refreshExpiryDays = 30;
    const expiresAt = new Date(Date.now() + refreshExpiryDays * 24 * 60 * 60 * 1000);

    const session = await this.prisma.session.create({
      data: {
        accountId,
        refreshTokenHash,
        expiresAt,
      },
    });

    // Prefix with session.id so refreshToken() performs O(1) indexed lookup
    const compositeRefreshToken = `${session.id}.${rawSecret}`;

    return {
      accessToken,
      refreshToken: compositeRefreshToken,
      expiresIn: 900, // 15 min in seconds
      isNewAccount,
    };
  }

  private async checkOtpRateLimit(phoneNumber: string, redactedIp?: string) {
    const limitPerHour = parseInt(this.configService.get('OTP_RATE_LIMIT_PER_HOUR', '5'));
    const ipLimitPerHour = parseInt(this.configService.get('OTP_IP_RATE_LIMIT_PER_HOUR', '20'));
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const recentPhoneCount = await this.prisma.otpAttempt.count({
      where: {
        phoneNumber,
        requestedAt: { gte: oneHourAgo },
      },
    });

    if (recentPhoneCount >= limitPerHour) {
      this.logger.warn(`OTP rate limit exceeded for phone: ${phoneNumber.slice(0, 3)}****`);
      throw new HttpException(
        {
          errorCode: 'OTP_RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please wait before requesting another code.',
          correlationId: uuidv4(),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (redactedIp) {
      const recentIpCount = await this.prisma.otpAttempt.count({
        where: {
          ipAddress: redactedIp,
          requestedAt: { gte: oneHourAgo },
        },
      });

      if (recentIpCount >= ipLimitPerHour) {
        this.logger.warn(`OTP IP rate limit exceeded for subnet: ${redactedIp}`);
        throw new HttpException(
          {
            errorCode: 'OTP_RATE_LIMIT_EXCEEDED',
            message: 'Too many requests from this network. Please wait before trying again.',
            correlationId: uuidv4(),
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  /** Redact the last octet of an IP for privacy */
  private redactIp(ip: string): string {
    const parts = ip.split('.');
    if (parts.length === 4) {
      parts[3] = 'xxx';
      return parts.join('.');
    }
    return ip.replace(/:[^:]+$/, ':xxxx'); // IPv6 approximation
  }

  async validateAccountById(accountId: string) {
    return this.prisma.account.findUnique({
      where: { id: accountId, status: 'ACTIVE' },
    });
  }
}
