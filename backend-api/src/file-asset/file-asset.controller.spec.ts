import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { FileAssetController } from './file-asset.controller';
import { FileAssetService } from './file-asset.service';

const tenantId = '00000000-0000-4000-8000-000000000001';

describe('FileAssetController', () => {
  let app: INestApplication;
  const create = jest.fn().mockResolvedValue({ success: true });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FileAssetController],
      providers: [{ provide: FileAssetService, useValue: { create } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it.each([
    ['null', 400],
    ['5', 400],
    ['{"path":"photos"}', 400],
    ['{"path":"photos","tenantId":"1"}', 400],
    [`{"path":5,"tenantId":"${tenantId}"}`, 400],
    [`{"path":"photos","tenantId":"${tenantId}"}`, 201],
  ])('create_Data%s_Answers%i', async (uploadData, expectedStatus) => {
    const upload = await request(app.getHttpServer())
      .post('/file-asset')
      .field('data', uploadData)
      .attach('file', Buffer.from('photo'), 'upload.jpg');

    expect(upload.status).toBe(expectedStatus);
  });
});
