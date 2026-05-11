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

  async execute(s3Uri: string, expiration = 60 * 60 * 24 * 7): Promise<string> {
    if (!s3Uri.startsWith('s3://')) {
      throw new Error('El path debe empezar con s3://');
    }

    const withoutPrefix = s3Uri.replace('s3://', '');
    const [bucket, ...keyParts] = withoutPrefix.split('/');
    const key = keyParts.join('/');

    return this.signedUrlGenerator.generate({ bucket, key, expiration });
  }
}
