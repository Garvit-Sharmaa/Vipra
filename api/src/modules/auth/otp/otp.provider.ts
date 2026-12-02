import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface OtpSendResult {
  success: boolean;
  requestId: string;
}

/**
 * Abstract OTP provider interface.
 * The mobile app and API consumers never know which SMS vendor is configured.
 */
export abstract class OtpProvider {
  abstract sendOtp(countryCode: string, phoneNumber: string, otp: string): Promise<OtpSendResult>;
}

/**
 * Fake OTP provider for local development and automated testing — always uses "000000".
 * NEVER use in production.
 */
@Injectable()
export class FakeOtpProvider extends OtpProvider {
  private readonly logger = new Logger(FakeOtpProvider.name);
  private readonly DEV_OTP = '000000';

  async sendOtp(countryCode: string, phoneNumber: string, _otp?: string): Promise<OtpSendResult> {
    const maskedPhone = phoneNumber.slice(0, 3) + '****' + phoneNumber.slice(-2);
    this.logger.warn(
      `[DEV ONLY] OTP for ${countryCode} ${maskedPhone}: ${this.DEV_OTP} (never log real OTPs in production)`,
    );
    return {
      success: true,
      requestId: `fake_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  getDevOtp(): string {
    return this.DEV_OTP;
  }
}

/**
 * MSG91 SMS OTP Provider (recommended for India +91 traffic).
 * Required env vars: MSG91_AUTH_KEY, MSG91_TEMPLATE_ID
 */
@Injectable()
export class Msg91OtpProvider extends OtpProvider {
  private readonly logger = new Logger(Msg91OtpProvider.name);

  constructor(private readonly configService: ConfigService) {
    super();
  }

  async sendOtp(countryCode: string, phoneNumber: string, otp: string): Promise<OtpSendResult> {
    const authKey = this.configService.get<string>('MSG91_AUTH_KEY');
    const templateId = this.configService.get<string>('MSG91_TEMPLATE_ID');

    if (!authKey || !templateId) {
      this.logger.error('MSG91_AUTH_KEY or MSG91_TEMPLATE_ID is missing');
      return { success: false, requestId: '' };
    }

    const mobile = `${countryCode.replace(/^\+/, '')}${phoneNumber}`;
    const maskedPhone = phoneNumber.slice(0, 3) + '****' + phoneNumber.slice(-2);

    try {
      const response = await fetch('https://control.msg91.com/api/v5/otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authkey: authKey,
        },
        body: JSON.stringify({
          template_id: templateId,
          mobile,
          otp,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        type?: string;
        request_id?: string;
        message?: string;
      };

      if (!response.ok || payload.type === 'error') {
        this.logger.error(`MSG91 OTP failed for ${maskedPhone}: status=${response.status}`);
        return { success: false, requestId: '' };
      }

      return {
        success: true,
        requestId: payload.request_id || `msg91_${Date.now()}`,
      };
    } catch (err) {
      this.logger.error(
        `MSG91 OTP transport error for ${maskedPhone}: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      return { success: false, requestId: '' };
    }
  }
}

/**
 * Twilio SMS OTP Provider (recommended for international / diaspora traffic).
 * Required env vars: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER
 */
@Injectable()
export class TwilioOtpProvider extends OtpProvider {
  private readonly logger = new Logger(TwilioOtpProvider.name);

  constructor(private readonly configService: ConfigService) {
    super();
  }

  async sendOtp(countryCode: string, phoneNumber: string, otp: string): Promise<OtpSendResult> {
    const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    const fromNumber = this.configService.get<string>('TWILIO_FROM_NUMBER');

    if (!accountSid || !authToken || !fromNumber) {
      this.logger.error('Twilio credentials (TWILIO_ACCOUNT_SID/AUTH_TOKEN/FROM_NUMBER) missing');
      return { success: false, requestId: '' };
    }

    const to = `${countryCode.startsWith('+') ? countryCode : `+${countryCode}`}${phoneNumber}`;
    const maskedPhone = phoneNumber.slice(0, 3) + '****' + phoneNumber.slice(-2);
    const body = new URLSearchParams({
      To: to,
      From: fromNumber,
      Body: `Your VIPRA Connect verification code is ${otp}. Valid for 5 minutes. Do not share this code.`,
    });

    const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        },
      );

      const payload = (await response.json().catch(() => ({}))) as { sid?: string };

      if (!response.ok || !payload.sid) {
        this.logger.error(`Twilio OTP failed for ${maskedPhone}: status=${response.status}`);
        return { success: false, requestId: '' };
      }

      return {
        success: true,
        requestId: payload.sid,
      };
    } catch (err) {
      this.logger.error(
        `Twilio OTP transport error for ${maskedPhone}: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      return { success: false, requestId: '' };
    }
  }
}

/**
 * Factory to select the configured OTP provider based on OTP_PROVIDER env var.
 * Supported values: FAKE (default for dev), MSG91, TWILIO.
 */
@Injectable()
export class OtpProviderFactory {
  constructor(
    private readonly configService: ConfigService,
    private readonly fakeOtpProvider: FakeOtpProvider,
    private readonly msg91OtpProvider: Msg91OtpProvider,
    private readonly twilioOtpProvider: TwilioOtpProvider,
  ) {}

  getProvider(): OtpProvider {
    const providerName = this.configService.get<string>('OTP_PROVIDER', 'FAKE');
    switch (providerName.toUpperCase()) {
      case 'FAKE':
        return this.fakeOtpProvider;
      case 'MSG91':
        return this.msg91OtpProvider;
      case 'TWILIO':
        return this.twilioOtpProvider;
      default:
        throw new Error(`Unknown OTP provider: ${providerName}. Supported: FAKE, MSG91, TWILIO.`);
    }
  }
}
