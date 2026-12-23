import {
  BadRequestException,
  Body,
  Controller,
  INestApplication,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { HttpExceptionFilter } from './http-exception.filter';
import { HttpLoggingInterceptor } from './http-logging.interceptor';

const secrets = {
  newPassword: 'NewPassword-1',
  refreshToken: 'refresh-token-value',
  dniNumber: '1700000001',
  email: 'client@example.test',
};

@Controller('probe')
class ProbeController {
  @Post('success')
  succeed(@Body() body: typeof secrets) {
    return { accessToken: 'access-token-value', user: body };
  }

  @Post('failure')
  fail(@Body() body: typeof secrets) {
    throw new BadRequestException({
      message: `Rejected ${body.email} ${body.dniNumber}`,
      received: body,
    });
  }
}

describe('HTTP logging', () => {
  let app: INestApplication;
  let written: string[];

  beforeEach(async () => {
    written = [];
    const capture = (line: string) => void written.push(line);
    jest.spyOn(console, 'log').mockImplementation(capture);
    jest.spyOn(console, 'error').mockImplementation(capture);
    const testingModule = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();
    app = testingModule.createNestApplication({ logger: false });
    app.useGlobalInterceptors(new HttpLoggingInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it.each([
    ['success', 201, '"statusCode":201'],
    ['failure', 400, '"status":400'],
  ])(
    'intercept_%sRoute_logsOutcomeWithoutContent',
    async (route, status, loggedStatus) => {
      await request(app.getHttpServer())
        .post(`/probe/${route}?search=${secrets.email}`)
        .set('Authorization', 'Bearer session-token-value')
        .send(secrets)
        .expect(status);

      const output = written.join('\n');
      expect(output).toContain(`"path":"/probe/${route}"`);
      expect(output).toContain(loggedStatus);
      expect(output).not.toMatch(
        /NewPassword-1|token-value|1700000001|example\.test/,
      );
    },
  );

  it('filter_unknownRouteWithQuery_logsPathOnly', async () => {
    await request(app.getHttpServer())
      .get('/missing?search=Private%20Name&email=client%40example.test')
      .expect(404);

    const output = written.join('\n');
    expect(output).toContain('"path":"/missing"');
    expect(output).not.toMatch(/Private|example\.test/);
  });

  it('filter_malformedJson_omitsBodyFragment', async () => {
    await request(app.getHttpServer())
      .post('/probe/success')
      .set('Content-Type', 'application/json')
      .send('{"pin":x"My-secret"}')
      .expect(400);

    const output = written.join('\n');
    expect(output).toContain('Body is not valid JSON');
    expect(output).not.toMatch(/pin|My-secret/);
  });
});
