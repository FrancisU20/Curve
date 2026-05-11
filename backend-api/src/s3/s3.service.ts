import { Injectable } from '@nestjs/common';
import { GeneratePresignedUrlUseCase } from './application/use-cases';

@Injectable()
export class S3Service {
  constructor(
    private readonly generatePresignedUrlUseCase: GeneratePresignedUrlUseCase,
  ) {}

  async generatePresignedUrl(
    s3Uri: string,
    expiration = 60 * 60 * 24 * 7,
  ): Promise<string> {
    return this.generatePresignedUrlUseCase.execute(s3Uri, expiration);
  }
}
