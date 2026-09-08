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
import { Observable, catchError, map, tap, throwError } from 'rxjs';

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

const sensitiveKeys = new Set([
  'authorization',
  'cookie',
  'password',
  'token',
  'secret',
  'access_token',
  'refresh_token',
]);

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify('[unserializable]');
  }
}

function sanitize(value: any, depth = 0): any {
  if (value === null || value === undefined) {
    return value;
  }

  if (depth > 4) {
    return '[max-depth]';
  }

  if (Buffer.isBuffer(value)) {
    return `[buffer:${value.length}]`;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }

  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        sensitiveKeys.has(key.toLowerCase())
          ? '[redacted]'
          : sanitize(item, depth + 1),
      ]),
    );
  }

  if (typeof value === 'string' && value.length > 2000) {
    return `${value.slice(0, 2000)}...[truncated:${value.length}]`;
  }

  return value;
}

function errorPayload(error: unknown) {
  if (error instanceof Error) {
    const extra = error as Error & {
      status?: unknown;
      code?: unknown;
      response?: unknown;
    };

    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      status: extra.status,
      code: extra.code,
      response: sanitize(extra.response),
    };
  }

  return sanitize(error);
}

function headerValue(
  headers: Record<string, unknown> | undefined,
  name: string,
) {
  const entry = Object.entries(headers ?? {}).find(
    ([key]) => key.toLowerCase() === name.toLowerCase(),
  );

  return entry?.[1];
}

function requestMetadata(request: any) {
  return {
    method: request?.method,
    path: request?.originalUrl ?? request?.url,
    requestId:
      headerValue(request?.headers, 'x-request-id') ??
      headerValue(request?.headers, 'x-amzn-trace-id'),
    sourceIp: headerValue(request?.headers, 'x-forwarded-for'),
    userAgent: headerValue(request?.headers, 'user-agent'),
  };
}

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

class LambdaHttpLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest();
    const startedAt = Date.now();
    const baseLog = requestMetadata(request);
    const requestLog = {
      ...baseLog,
      query: sanitize(request.query),
      headers: sanitize(request.headers),
      body: sanitize(request.body),
      file: request.file
        ? {
            fieldname: request.file.fieldname,
            originalname: request.file.originalname,
            mimetype: request.file.mimetype,
            size: request.file.size,
          }
        : undefined,
    };

    console.log(`REQUEST ${safeJson(requestLog)}`);

    return next.handle().pipe(
      tap((responseBody) => {
        const response = http.getResponse();

        console.log(
          `RESPONSE ${safeJson({
            method: request.method,
            path: baseLog.path,
            requestId: baseLog.requestId,
            statusCode: response.statusCode,
            durationMs: Date.now() - startedAt,
            body: sanitize(responseBody),
          })}`,
        );
      }),
      catchError((error) => {
        request.__lambdaErrorLogged = true;

        console.error(
          `ERROR ${safeJson({
            ...baseLog,
            durationMs: Date.now() - startedAt,
            error: errorPayload(error),
          })}`,
        );

        return throwError(() => error);
      }),
    );
  }
}

@Catch()
class LambdaExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();

    if (!request?.__lambdaErrorLogged) {
      console.error(
        `ERROR ${safeJson({
          ...requestMetadata(request),
          error: errorPayload(exception),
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
    new LambdaHttpLoggingInterceptor(),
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
      `ERROR ${safeJson({
        requestId: context.awsRequestId,
        method: request?.method,
        path: request?.path ?? event?.rawPath,
        queryStringParameters: event?.queryStringParameters,
        error: errorPayload(error),
      })}`,
    );

    throw error;
  }
};
