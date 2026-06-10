type ErrorDetails = {
  name?: string;
  message?: string;
  stack?: string;
  status?: unknown;
  code?: unknown;
  metadata?: unknown;
};

function serializeError(error: unknown): ErrorDetails | unknown {
  if (!(error instanceof Error)) {
    return error;
  }

  const extra = error as Error & {
    status?: unknown;
    code?: unknown;
    $metadata?: unknown;
  };

  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
    status: extra.status,
    code: extra.code,
    metadata: extra.$metadata,
  };
}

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
        error: serializeError(error),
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
