import { INestApplication } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { generateKeyPairSync, sign } from 'crypto';
import * as request from 'supertest';
import { RecentSessionStrategy } from 'src/auth/recent-session.strategy';
import { CreateFileAssetUseCase } from './application/use-cases';
import { FILE_ASSET_REPOSITORY } from './domain/ports/file-asset.repository.port';
import { OBJECT_STORAGE } from './domain/ports/object-storage.port';
import { FileAssetController } from './file-asset.controller';
import { FileAssetService } from './file-asset.service';

const mockPublicKey = jest.fn<string, []>();

jest.mock('jwks-rsa', () => ({
  passportJwtSecret:
    () =>
    (
      _request: unknown,
      _token: unknown,
      done: (error: null, key: string) => void,
    ) =>
      done(null, mockPublicKey()),
}));

const tenantId = '00000000-0000-4000-8000-000000000001';
const photoData = JSON.stringify({ path: 'clients-photos/1', tenantId });
const paymentData = JSON.stringify({ path: 'clients-payments/1', tenantId });
const hour = 60 * 60;
const cognitoKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const otherKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });

const encode = (part: object) =>
  Buffer.from(JSON.stringify(part)).toString('base64url');

const bearer = (secondsToExpire: number, keys = cognitoKeys) => {
  const exp = Math.floor(Date.now() / 1000) + secondsToExpire;
  const unsigned = `${encode({ alg: 'RS256' })}.${encode({ sub: 'user-1', exp })}`;
  const signature = sign('sha256', Buffer.from(unsigned), keys.privateKey);
  return `Bearer ${unsigned}.${signature.toString('base64url')}`;
};

describe('FileAssetController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    mockPublicKey.mockReturnValue(
      cognitoKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    );
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [FileAssetController],
      providers: [
        FileAssetService,
        CreateFileAssetUseCase,
        RecentSessionStrategy,
        {
          provide: FILE_ASSET_REPOSITORY,
          useValue: {
            findTenantById: jest.fn().mockResolvedValue({ code: 'curve' }),
            create: jest.fn().mockReturnValue({}),
            save: jest.fn().mockResolvedValue({ id: 'file-1' }),
          },
        },
        {
          provide: OBJECT_STORAGE,
          useValue: { uploadObject: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  const upload = (uploadData: string, authorization = '') =>
    request(app.getHttpServer())
      .post('/file-asset')
      .set('Authorization', authorization)
      .field('data', uploadData)
      .attach('file', Buffer.from('photo'), 'upload.jpg');

  it.each([
    ['null'],
    ['5'],
    ['{"path":"clients-photos"}'],
    ['{"path":"clients-photos","tenantId":"1"}'],
    [`{"path":5,"tenantId":"${tenantId}"}`],
    [`{"path":"clients-photos","tenantId":"${tenantId}","fileName":"../a"}`],
  ])('create_MalformedData%s_AnswersBadRequest', async (uploadData) => {
    expect((await upload(uploadData)).status).toBe(400);
  });

  it.each([
    ['PhotoWithoutSession', photoData, '', 201],
    ['PhotoWithOldSession', photoData, bearer(-48 * hour), 201],
    ['PaymentWithSession', paymentData, bearer(hour), 201],
    ['PaymentWithRecentlyExpiredSession', paymentData, bearer(-hour), 201],
    ['PaymentWithoutSession', paymentData, '', 401],
    ['PaymentWithOldSession', paymentData, bearer(-48 * hour), 401],
    ['PaymentWithForgedSession', paymentData, bearer(hour, otherKeys), 401],
  ])('create_%s_Answers', async (_case, uploadData, authorization, status) => {
    expect((await upload(uploadData, authorization)).status).toBe(status);
  });

  it.each([
    [photoData, 201],
    [paymentData, 401],
  ])(
    'create_KeyLookupThrows_ContinuesWithoutSession%s',
    async (uploadData, status) => {
      mockPublicKey.mockImplementationOnce(() => {
        throw new TypeError('malformed header');
      });

      expect((await upload(uploadData, bearer(hour))).status).toBe(status);
    },
  );
});
