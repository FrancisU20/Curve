import { ErrorDetails } from './error-details';
import { LoggableError } from './loggable-error';
import { redactText } from './redact-text';

function stackFrames(stack = ''): string {
  return stack
    .split('\n')
    .filter((line) => /^\s+at /.test(line))
    .join('\n');
}

function errorMessage(error: LoggableError): string {
  const reasons = error.response?.message;
  return Array.isArray(reasons) ? reasons.join('; ') : error.message;
}

export function describeError(error: unknown): ErrorDetails {
  if (!(error instanceof Error)) return { name: typeof error };

  const loggable = error as LoggableError;

  return {
    name: loggable.name,
    message: redactText(errorMessage(loggable)),
    stack: stackFrames(loggable.stack),
    status: loggable.status,
    code: loggable.code,
    awsRequestId: loggable.$metadata?.requestId,
  };
}
