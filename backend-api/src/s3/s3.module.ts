// src/s3/s3.module.ts
import { Module } from '@nestjs/common';
import { S3Service } from './s3.service';
import { S3Controller } from './s3.controller';
import { SIGNED_URL_GENERATOR } from './domain/ports/signed-url-generator.port';
import { GeneratePresignedUrlUseCase } from './application/use-cases';
import { S3SignedUrlAdapter } from './infrastructure/storage/s3-signed-url.adapter';

@Module({
  providers: [
    S3Service,
    GeneratePresignedUrlUseCase,
    {
      provide: SIGNED_URL_GENERATOR,
      useClass: S3SignedUrlAdapter,
    },
  ],
  controllers: [S3Controller],
  exports: [S3Service],
})
export class S3Module {}
