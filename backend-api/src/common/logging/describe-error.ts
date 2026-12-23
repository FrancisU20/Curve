import { ErrorDetails } from './error-details';
import { redactText } from './redact-text';

type LoggableError = Error & {
  status?: number;
  code?: string;
  $metadata?: { requestId?: string };
};

function stackFrames(stack = ''): string {
  return stack
    .split('\n')
    .filter((line) => /^\s+at /.test(line))
    .join('\n');
}

export function describeError(error: unknown): ErrorDetails {
  if (!(error instanceof Error)) return { name: typeof error };

  const loggable = error as LoggableError;

  return {
    name: loggable.name,
    message: redactText(loggable.message),
    stack: redactText(stackFrames(loggable.stack)),
    status: loggable.status,
    code: loggable.code,
    awsRequestId: loggable.$metadata?.requestId,
  };
}
