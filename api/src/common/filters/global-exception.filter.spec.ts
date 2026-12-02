import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, HttpStatus } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';

function createMockHost(correlationId = 'corr-123') {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const response = { status };
  const request = { method: 'POST', url: '/api/v1/members/me', correlationId };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as any;
  return { host, status, json };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('formats HttpException responses with correlationId', () => {
    const { host, status, json } = createMockHost('corr-abc');
    filter.catch(
      new BadRequestException({ errorCode: 'CONSENT_REQUIRED', message: 'Consent required' }),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        errorCode: 'CONSENT_REQUIRED',
        message: 'Consent required',
        correlationId: 'corr-abc',
      }),
    );
  });

  it('maps Prisma P2002 unique violations to 409 Conflict without leaking schema details', () => {
    const { host, status, json } = createMockHost('corr-p2002');
    filter.catch({ code: 'P2002', meta: { target: ['phoneNumber'] } }, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      errorCode: 'DUPLICATE_RECORD',
      message: 'A record with these unique details already exists.',
      correlationId: 'corr-p2002',
    });
  });

  it('returns safe generic 500 message without exposing raw internal error text', () => {
    const { host, status, json } = createMockHost('corr-500');
    filter.catch(new Error('Sensitive SQL detail for +919876543210'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const payload = json.mock.calls[0][0];
    expect(payload.errorCode).toBe('INTERNAL_SERVER_ERROR');
    expect(payload.message).not.toContain('9876543210');
    expect(payload.message).not.toContain('SQL');
    expect(payload.correlationId).toBe('corr-500');
  });
});
