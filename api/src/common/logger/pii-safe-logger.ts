import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { redactPii } from '../utils/pii-redaction';

/**
 * Production-safe NestJS logger:
 * - Redacts phone numbers, emails, OTPs, and tokens across all log outputs.
 * - Emits structured JSON lines in production for log aggregators (CloudWatch/Datadog/Loki).
 */
export class PiiSafeLogger extends ConsoleLogger {
  private readonly jsonMode: boolean;

  constructor(context = 'VIPRA-API') {
    const levels: LogLevel[] =
      process.env.NODE_ENV === 'production'
        ? ['error', 'warn', 'log']
        : ['error', 'warn', 'log', 'debug'];
    super(context, { logLevels: levels });
    this.jsonMode = process.env.NODE_ENV === 'production';
  }

  private emit(level: 'log' | 'error' | 'warn' | 'debug' | 'verbose', message: unknown, context?: string) {
    const safeMessage = redactPii(message);
    if (this.jsonMode) {
      const entry = {
        timestamp: new Date().toISOString(),
        level: level.toUpperCase(),
        context: context || this.context || 'Application',
        message: safeMessage,
      };
      const stream = level === 'error' ? process.stderr : process.stdout;
      stream.write(JSON.stringify(entry) + '\n');
      return;
    }

    switch (level) {
      case 'error':
        super.error(safeMessage, undefined, context);
        break;
      case 'warn':
        super.warn(safeMessage, context);
        break;
      case 'debug':
        super.debug(safeMessage, context);
        break;
      case 'verbose':
        super.verbose(safeMessage, context);
        break;
      default:
        super.log(safeMessage, context);
    }
  }

  override log(message: unknown, context?: string) {
    this.emit('log', message, context);
  }

  override warn(message: unknown, context?: string) {
    this.emit('warn', message, context);
  }

  override error(message: unknown, stack?: string, context?: string) {
    const safeStack = stack ? redactPii(stack) : undefined;
    if (this.jsonMode) {
      const entry = {
        timestamp: new Date().toISOString(),
        level: 'ERROR',
        context: context || this.context || 'Application',
        message: redactPii(message),
        ...(safeStack ? { stack: safeStack } : {}),
      };
      process.stderr.write(JSON.stringify(entry) + '\n');
      return;
    }
    super.error(redactPii(message), safeStack, context);
  }

  override debug(message: unknown, context?: string) {
    this.emit('debug', message, context);
  }
}
