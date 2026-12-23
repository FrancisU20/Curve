import { describeError } from './describe-error';

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify({
      error: '[unserializable-log-payload]',
    });
  }
}

export class AppLogger {
  static error(
    context: string,
    error: unknown,
    meta?: Record<string, unknown>,
  ): void {
    console.error(
      `ERROR ${safeJson({
        context,
        ...(meta ?? {}),
        error: describeError(error),
      })}`,
    );
  }

  static warn(
    context: string,
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    console.warn(`WARN ${safeJson({ context, message, ...(meta ?? {}) })}`);
  }

  static log(
    context: string,
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    console.log(`INFO ${safeJson({ context, message, ...(meta ?? {}) })}`);
  }
}
