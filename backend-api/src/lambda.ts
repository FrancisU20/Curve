// v2
import { Handler } from 'aws-lambda';
import { configure as serverlessExpress } from '@codegenie/serverless-express';
import { NestFactory } from '@nestjs/core';
import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExecutionContext,
  ExceptionFilter,
  HttpException,
  NestInterceptor,
} from '@nestjs/common';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';
import * as compression from 'compression';
import * as express from 'express';
import helmet from 'helmet';
import { Observable, map } from 'rxjs';
import { describeError } from './common/logging/describe-error';
import { describeRequest } from './common/logging/describe-request';
import { HttpLoggingInterceptor } from './common/logging/http-logging.interceptor';
import { LoggedRequest } from './common/logging/logged-request';

// ── camelCase converter (inline — avoids ESM incompatibility of camelcase-keys) ──
function snakeToCamel(s: string): string {
  return s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}
function deepCamelCase(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(deepCamelCase);
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        snakeToCamel(k),
        deepCamelCase(v),
      ]),
    );
  }
  return value;
}

let cachedHandler: Handler;

class CamelCaseInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) => {
        if (data === null || data === undefined) return data;
        try {
          return deepCamelCase(data);
        } catch {
          return data;
        }
      }),
    );
  }
}

@Catch()
class LambdaExceptionFilter implements ExceptionFilter {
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

async function bootstrap(): Promise<Handler> {
  const expressApp = express();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
    { logger: ['error', 'warn'] },
  );

  // Orígenes permitidos por entorno via env var (CDK los inyecta por stack)
  // — antes estaba fijo a los dominios de producción, así que el frontend
  // de cualquier otro entorno (dev, o un tenant nuevo) recibía CORS
  // bloqueado por el navegador sin ningún error visible en la respuesta
  // (el preflight simplemente no incluye Access-Control-Allow-Origin).
  const allowedOrigins = (
    process.env.ALLOWED_ORIGINS ??
    'https://curvexperience.com,https://www.curvexperience.com'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  app.use(helmet());
  app.use(compression());
  app.use(bodyParser.json({ limit: '10mb' }));
  app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));
  app.useGlobalInterceptors(
    new CamelCaseInterceptor(),
    new HttpLoggingInterceptor(),
  );
  app.useGlobalFilters(new LambdaExceptionFilter());

  await app.init();

  return serverlessExpress({ app: expressApp });
}

export const handler: Handler = async (event, context, callback) => {
  try {
    cachedHandler ??= await bootstrap();
    return await cachedHandler(event, context, callback);
  } catch (error) {
    const request = event?.requestContext?.http;

    console.error(
      `ERROR ${JSON.stringify({
        requestId: context.awsRequestId,
        method: request?.method,
        path: request?.path ?? event?.rawPath,
        error: describeError(error),
      })}`,
    );

    throw error;
  }
};
