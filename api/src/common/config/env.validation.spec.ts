import { describe, it, expect } from 'vitest';
import { validateProductionEnv } from './env.validation';

const validProdEnv = (): Record<string, string> => ({
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@db.vipra.org:5432/vipra_prod',
  JWT_ACCESS_SECRET: 'a'.repeat(64),
  JWT_REFRESH_SECRET: 'b'.repeat(64),
  OTP_PROVIDER: 'MSG91',
  MSG91_AUTH_KEY: 'live-msg91-key',
  MSG91_TEMPLATE_ID: 'dlt-template-01',
  CORS_ORIGINS: 'https://admin.vipra.org',
});

describe('validateProductionEnv', () => {
  it('skips validation outside production', () => {
    expect(() => validateProductionEnv({ NODE_ENV: 'development' })).not.toThrow();
    expect(() => validateProductionEnv({})).not.toThrow();
  });

  it('passes for a valid production MSG91 configuration', () => {
    expect(() => validateProductionEnv(validProdEnv())).not.toThrow();
  });

  it('passes for a valid production TWILIO configuration', () => {
    const env = {
      ...validProdEnv(),
      OTP_PROVIDER: 'TWILIO',
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok-xyz',
      TWILIO_FROM_NUMBER: '+15551234567',
    };
    expect(() => validateProductionEnv(env)).not.toThrow();
  });

  it('rejects OTP_PROVIDER=FAKE in production unless explicitly allowed for staging', () => {
    const env = { ...validProdEnv(), OTP_PROVIDER: 'FAKE' };
    expect(() => validateProductionEnv(env)).toThrow(/OTP_PROVIDER=FAKE is forbidden/);

    expect(() =>
      validateProductionEnv({ ...env, ALLOW_FAKE_OTP_IN_PROD: 'true' }),
    ).not.toThrow();
  });

  it('rejects weak or placeholder JWT secrets and localhost/wildcard CORS in production', () => {
    expect(() =>
      validateProductionEnv({
        ...validProdEnv(),
        JWT_ACCESS_SECRET: 'fallback-dev-secret-change-me-1234567890',
      }),
    ).toThrow(/placeholder or development secret/);

    expect(() =>
      validateProductionEnv({
        ...validProdEnv(),
        CORS_ORIGINS: 'http://localhost:3001',
      }),
    ).toThrow(/CORS_ORIGINS/);
  });
});
