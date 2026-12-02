import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  FakeOtpProvider,
  Msg91OtpProvider,
  TwilioOtpProvider,
  OtpProviderFactory,
} from './otp.provider';

describe('OTP Providers & Factory', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('FakeOtpProvider returns success and dev OTP 000000', async () => {
    const provider = new FakeOtpProvider();
    const res = await provider.sendOtp('+91', '9876543210', '000000');
    expect(res.success).toBe(true);
    expect(res.requestId).toMatch(/^fake_/);
    expect(provider.getDevOtp()).toBe('000000');
  });

  it('Msg91OtpProvider returns failure when credentials are missing', async () => {
    const config = { get: vi.fn().mockReturnValue(undefined) } as any;
    const provider = new Msg91OtpProvider(config);
    const res = await provider.sendOtp('+91', '9876543210', '482910');
    expect(res.success).toBe(false);
  });

  it('Msg91OtpProvider posts formatted mobile and OTP to MSG91 API', async () => {
    const config = {
      get: vi.fn((k: string) =>
        k === 'MSG91_AUTH_KEY' ? 'test-auth-key' : k === 'MSG91_TEMPLATE_ID' ? 'tmpl-1' : undefined,
      ),
    } as any;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ type: 'success', request_id: 'msg91-123' }),
    });
    global.fetch = fetchMock as any;

    const provider = new Msg91OtpProvider(config);
    const res = await provider.sendOtp('+91', '9876543210', '482910');

    expect(res).toEqual({ success: true, requestId: 'msg91-123' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://control.msg91.com/api/v5/otp',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ authkey: 'test-auth-key' }),
        body: JSON.stringify({ template_id: 'tmpl-1', mobile: '919876543210', otp: '482910' }),
      }),
    );
  });

  it('TwilioOtpProvider returns failure when credentials are missing', async () => {
    const config = { get: vi.fn().mockReturnValue(undefined) } as any;
    const provider = new TwilioOtpProvider(config);
    const res = await provider.sendOtp('+1', '5551234567', '739201');
    expect(res.success).toBe(false);
  });

  it('TwilioOtpProvider posts Basic-authenticated message to Twilio API', async () => {
    const env: Record<string, string> = {
      TWILIO_ACCOUNT_SID: 'AC12345',
      TWILIO_AUTH_TOKEN: 'secret-tok',
      TWILIO_FROM_NUMBER: '+15550001111',
    };
    const config = { get: vi.fn((k: string) => env[k]) } as any;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: vi.fn().mockResolvedValue({ sid: 'SM999' }),
    });
    global.fetch = fetchMock as any;

    const provider = new TwilioOtpProvider(config);
    const res = await provider.sendOtp('+1', '5551234567', '739201');

    expect(res).toEqual({ success: true, requestId: 'SM999' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.twilio.com/2010-04-01/Accounts/AC12345/Messages.json',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/x-www-form-urlencoded',
        }),
      }),
    );
  });

  it('OtpProviderFactory selects FAKE, MSG91, TWILIO and rejects unknown providers', () => {
    const fake = new FakeOtpProvider();
    const msg91 = new Msg91OtpProvider({ get: vi.fn() } as any);
    const twilio = new TwilioOtpProvider({ get: vi.fn() } as any);

    const makeFactory = (providerName: string) =>
      new OtpProviderFactory(
        { get: vi.fn().mockReturnValue(providerName) } as any,
        fake,
        msg91,
        twilio,
      );

    expect(makeFactory('FAKE').getProvider()).toBe(fake);
    expect(makeFactory('MSG91').getProvider()).toBe(msg91);
    expect(makeFactory('twilio').getProvider()).toBe(twilio);
    expect(() => makeFactory('INVALID').getProvider()).toThrow(/Unknown OTP provider/);
  });
});
