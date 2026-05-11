import { Injectable } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import s3Client from 'src/aws/s3_client';
import { ObjectStoragePort } from '../../domain/ports/object-storage.port';

@Injectable()
export class S3ObjectStorageAdapter implements ObjectStoragePort {
  async uploadPublicObject(params: {
    bucket: string;
    key: string;
    body: Buffer;
  }): Promise<void> {
    try {
      const command = new PutObjectCommand({
        Bucket: params.bucket,
        Key: params.key,
        Body: params.body,
        ACL: 'public-read',
      });

      await s3Client.send(command);
    } catch (error) {
      AppLogger.error('Error al subir archivo a AWS S3', error);
      throw new Error('Error mientras se subía a S3.');
    }
  }
}
