import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { describeError } from './describe-error';
import { describeRequest } from './describe-request';
import { LoggedRequest } from './logged-request';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<LoggedRequest>();
    const response = http.getResponse();

    if (!request.lambdaErrorLogged) {
      console.error(
        `ERROR ${JSON.stringify({
          ...describeRequest(request),
          error: describeError(exception),
        })}`,
      );
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exRes = exception.getResponse();
      const body =
        typeof exRes === 'string'
          ? { statusCode: status, message: exRes, error: exception.name }
          : { ...(exRes as object), statusCode: status };
      response.status(status).json(body);
    } else {
      response.status(500).json({
        statusCode: 500,
        message: 'Internal server error',
        error: 'Internal Server Error',
      });
    }
  }
}
