import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { redactPii } from '../utils/pii-redaction';

interface PrismaLikeError {
  code?: string;
  meta?: Record<string, unknown>;
}

/**
 * Global exception filter that:
 * 1. Returns a consistent error JSON shape with correlationId.
 * 2. Maps Prisma database errors to safe HTTP status codes without leaking schema details.
 * 3. Redacts PII before writing error logs.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { correlationId?: string }>();

    const correlationId = request.correlationId || uuidv4();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = 'INTERNAL_SERVER_ERROR';
    let message = 'An unexpected error occurred. Please try again shortly.';
    let extraFields: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
        errorCode = HttpStatus[status] || errorCode;
      } else if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        errorCode = (record.errorCode as string) || HttpStatus[status] || errorCode;
        if (Array.isArray(record.message)) {
          message = 'Validation failed.';
          extraFields = { fieldErrors: record.message };
        } else if (typeof record.message === 'string') {
          message = record.message;
        }
        if (record.fieldErrors) {
          extraFields = { ...extraFields, fieldErrors: record.fieldErrors };
        }
      }
    } else if (this.isPrismaError(exception)) {
      const mapped = this.mapPrismaError(exception);
      status = mapped.status;
      errorCode = mapped.errorCode;
      message = mapped.message;
    }

    if (status >= 500) {
      const safeDetail = redactPii(
        exception instanceof Error ? exception.message : String(exception),
      );
      this.logger.error(
        JSON.stringify({
          correlationId,
          method: request.method,
          path: request.url,
          status,
          errorCode,
          detail: safeDetail,
        }),
      );
    }

    response.status(status).json({
      errorCode,
      message,
      correlationId,
      ...extraFields,
    });
  }

  private isPrismaError(err: unknown): err is PrismaLikeError {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      typeof (err as PrismaLikeError).code === 'string' &&
      /^P\d{4}$/.test((err as PrismaLikeError).code!)
    );
  }

  private mapPrismaError(err: PrismaLikeError): {
    status: number;
    errorCode: string;
    message: string;
  } {
    switch (err.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          errorCode: 'DUPLICATE_RECORD',
          message: 'A record with these unique details already exists.',
        };
      case 'P2025':
        return {
          status: HttpStatus.NOT_FOUND,
          errorCode: 'RECORD_NOT_FOUND',
          message: 'The requested record could not be found.',
        };
      case 'P2003':
        return {
          status: HttpStatus.BAD_REQUEST,
          errorCode: 'INVALID_REFERENCE',
          message: 'Referenced master-data item does not exist.',
        };
      default:
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          errorCode: 'DATABASE_ERROR',
          message: 'A database error occurred. Please try again shortly.',
        };
    }
  }
}
