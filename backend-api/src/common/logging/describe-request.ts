import { LoggedRequest } from './logged-request';
import { RequestMetadata } from './request-metadata';

export function describeRequest(request: LoggedRequest): RequestMetadata {
  return {
    method: request.method,
    path: request.originalUrl.split('?')[0],
    requestId: request.get('x-request-id') ?? request.get('x-amzn-trace-id'),
    sourceIp: request.get('x-forwarded-for'),
    userAgent: request.get('user-agent'),
    userSub: request.user?.sub,
  };
}
