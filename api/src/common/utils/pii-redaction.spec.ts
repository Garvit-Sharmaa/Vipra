import { describe, it, expect } from 'vitest';
import { redactPii } from './pii-redaction';

describe('redactPii', () => {
  it('redacts sensitive keys in objects', () => {
    const result = redactPii({
      phoneNumber: '9876543210',
      email: 'user@example.com',
      otp: '123456',
      accessToken: 'secret-jwt',
      memberId: 'VGF000001',
    });

    expect(result).toEqual({
      phoneNumber: '[REDACTED]',
      email: '[REDACTED]',
      otp: '[REDACTED]',
      accessToken: '[REDACTED]',
      memberId: 'VGF000001',
    });
  });

  it('redacts inline phone numbers (including E.164) and emails in strings', () => {
    const text = 'Login failed for 9876543210 and +919876543210 (test@vipra.org)';
    expect(redactPii(text)).toBe(
      'Login failed for [REDACTED_PHONE] and [REDACTED_PHONE] ([REDACTED_EMAIL])',
    );
  });
});

