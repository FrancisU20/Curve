import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Response } from 'express';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { describeError } from './describe-error';
import { describeRequest } from './describe-request';
import { LoggedRequest } from './logged-request';

export class HttpLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<LoggedRequest>();
    const startedAt = Date.now();
    const metadata = describeRequest(request);

    console.log(`REQUEST ${JSON.stringify(metadata)}`);

    return next.handle().pipe(
      tap(() => {
        console.log(
          `RESPONSE ${JSON.stringify({
            ...metadata,
            statusCode: http.getResponse<Response>().statusCode,
            durationMs: Date.now() - startedAt,
          })}`,
        );
      }),
      catchError((error) => {
        request.lambdaErrorLogged = true;

        console.error(
          `ERROR ${JSON.stringify({
            ...metadata,
            durationMs: Date.now() - startedAt,
            error: describeError(error),
          })}`,
        );

        return throwError(() => error);
      }),
    );
  }
}
