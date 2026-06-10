import { Inject, Injectable } from '@nestjs/common';
import {
  SIGNED_URL_GENERATOR,
  SignedUrlGeneratorPort,
} from '../../domain/ports/signed-url-generator.port';

@Injectable()
export class GeneratePresignedUrlUseCase {
  constructor(
    @Inject(SIGNED_URL_GENERATOR)
    private readonly signedUrlGenerator: SignedUrlGeneratorPort,
  ) {}

  async execute(s3Uri: string, expiration = 60 * 60): Promise<string> {
    let bucket: string;
    let key: string;

    if (s3Uri.startsWith('s3://')) {
      const withoutPrefix = s3Uri.replace('s3://', '');
      const parts = withoutPrefix.split('/');
      bucket = parts[0];
      key = parts.slice(1).join('/');
    } else if (
      s3Uri.startsWith('https://') &&
      s3Uri.includes('.s3.amazonaws.com/')
    ) {
      const url = new URL(s3Uri);
      bucket = url.hostname.split('.')[0];
      key = url.pathname.replace(/^\//, '');
    } else {
      throw new Error('URI de S3 inválida.');
    }

    return this.signedUrlGenerator.generate({ bucket, key, expiration });
  }
}
