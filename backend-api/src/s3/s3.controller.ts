// src/s3/s3.controller.ts
import { Controller, Get, Query } from '@nestjs/common';
import { S3Service } from './s3.service';

@Controller('files')
export class S3Controller {
  constructor(private readonly s3Service: S3Service) {}

  @Get('signed-url')
  async getSignedUrl(@Query('uri') uri: string): Promise<string> {
    return this.s3Service.generatePresignedUrl(uri);
  }
}
