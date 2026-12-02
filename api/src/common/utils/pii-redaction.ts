const SENSITIVE_KEYS = new Set([
  'otp',
  'password',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'phonenumber',
  'mobile',
  'whatsappnumber',
  'email',
]);

/**
 * Masks PII values in structured log metadata before writing to logs.
 */
export function redactPii<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    return input
      .replace(/(?<!\d)(\+?\d{1,3}[\s-]?)?\d{10}(?!\d)/g, '[REDACTED_PHONE]')
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]') as unknown as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactPii(item)) as unknown as T;
  }

  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactPii(value);
      }
    }
    return out as T;
  }

  return input;
}

