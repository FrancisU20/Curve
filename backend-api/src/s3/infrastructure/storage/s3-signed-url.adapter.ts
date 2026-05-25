import { Injectable } from '@nestjs/common';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AWS_REGION } from 'src/common/config/aws.config';
import { SignedUrlGeneratorPort } from '../../domain/ports/signed-url-generator.port';

@Injectable()
export class S3SignedUrlAdapter implements SignedUrlGeneratorPort {
  private readonly s3Client: S3Client;

  constructor() {
    this.s3Client = new S3Client({ region: AWS_REGION });
  }

  generate(params: {
    bucket: string;
    key: string;
    expiration: number;
  }): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
    });

    return getSignedUrl(this.s3Client, command, {
      expiresIn: params.expiration,
    });
  }
}
