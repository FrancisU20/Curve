export type LoggableError = Error & {
  status?: number;
  code?: string;
  response?: { message?: string | string[] };
  $metadata?: { requestId?: string };
};
