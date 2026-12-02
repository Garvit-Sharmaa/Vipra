/**
 * Fail-fast environment validation for production deployments.
 * Prevents the API from booting with insecure defaults, missing secrets,
 * or FAKE OTP enabled in production.
 */
export function validateProductionEnv(env: Record<string, string | undefined>): void {
  const nodeEnv = (env.NODE_ENV || 'development').toLowerCase();
  if (nodeEnv !== 'production') {
    return;
  }

  const errors: string[] = [];

  if (!env.DATABASE_URL || !env.DATABASE_URL.startsWith('postgres')) {
    errors.push('DATABASE_URL must be a valid PostgreSQL connection string in production.');
  }

  const validateSecret = (name: string, value?: string) => {
    if (!value || value.trim().length < 32) {
      errors.push(`${name} must be at least 32 characters in production.`);
      return;
    }
    const lower = value.toLowerCase();
    if (
      lower.includes('fallback') ||
      lower.includes('change_me') ||
      lower.includes('dev_access') ||
      lower.includes('dev_refresh')
    ) {
      errors.push(`${name} must not use a placeholder or development secret in production.`);
    }
  };

  validateSecret('JWT_ACCESS_SECRET', env.JWT_ACCESS_SECRET);
  validateSecret('JWT_REFRESH_SECRET', env.JWT_REFRESH_SECRET);

  const otpProvider = (env.OTP_PROVIDER || 'FAKE').toUpperCase();
  if (otpProvider === 'FAKE' && env.ALLOW_FAKE_OTP_IN_PROD !== 'true') {
    errors.push(
      'OTP_PROVIDER=FAKE is forbidden in production. Configure MSG91 or TWILIO (or set ALLOW_FAKE_OTP_IN_PROD=true only for isolated staging).',
    );
  } else if (otpProvider === 'MSG91') {
    if (!env.MSG91_AUTH_KEY || !env.MSG91_TEMPLATE_ID) {
      errors.push('MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are required when OTP_PROVIDER=MSG91.');
    }
  } else if (otpProvider === 'TWILIO') {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
      errors.push(
        'TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER are required when OTP_PROVIDER=TWILIO.',
      );
    }
  } else if (otpProvider !== 'FAKE') {
    errors.push(`Unsupported OTP_PROVIDER "${otpProvider}". Expected MSG91 or TWILIO.`);
  }

  const corsOrigins = (env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (corsOrigins.length === 0) {
    errors.push('CORS_ORIGINS must specify at least one explicit origin in production.');
  } else if (corsOrigins.some((o) => o === '*' || o.includes('localhost'))) {
    errors.push('CORS_ORIGINS must not contain "*" or localhost in production.');
  }

  if (errors.length > 0) {
    throw new Error(
      `[VIPRA API] Production environment validation failed:\n - ${errors.join('\n - ')}`,
    );
  }
}
