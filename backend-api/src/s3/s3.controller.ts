import { Controller, Get, Query } from '@nestjs/common';
import { Public } from 'src/auth/public.decorator';
import { S3Service } from './s3.service';

@Controller('files')
export class S3Controller {
  constructor(private readonly s3Service: S3Service) {}

  @Public()
  @Get('signed-url')
  async getSignedUrl(@Query('uri') uri: string): Promise<string> {
    return this.s3Service.generatePresignedUrl(uri);
  }
}
