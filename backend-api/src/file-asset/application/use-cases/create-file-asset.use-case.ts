import { Inject, Injectable } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { randomUUID } from 'crypto';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateFileAssetDto } from '../../dto/create-file-asset-dto';
import { FileAsset } from '../../entities/file-asset.entity';
import {
  FILE_ASSET_REPOSITORY,
  FileAssetRepositoryPort,
} from '../../domain/ports/file-asset.repository.port';
import {
  OBJECT_STORAGE,
  ObjectStoragePort,
} from '../../domain/ports/object-storage.port';

@Injectable()
export class CreateFileAssetUseCase {
  constructor(
    @Inject(FILE_ASSET_REPOSITORY)
    private readonly fileAssetRepository: FileAssetRepositoryPort,
    @Inject(OBJECT_STORAGE)
    private readonly objectStorage: ObjectStoragePort,
  ) {}

  async execute(
    createFileAssetDto: CreateFileAssetDto,
    file: Express.Multer.File,
  ): Promise<StandardResponse<FileAsset>> {
    try {
      if (!file?.buffer) {
        throw new Error(
          'El archivo subido no es válido, seleccione un nuevo archivo e intente nuevamente. 😢',
        );
      }

      const bucket = process.env.AWS_BUCKET_NAME!;
      const safePath = (createFileAssetDto.path ?? '')
        .replace(/\.\./g, '')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');
      const fileExtension = this.getFileExtension(file.originalname);
      const fileName =
        createFileAssetDto.fileName && createFileAssetDto.fileName.trim()
          ? `${createFileAssetDto.fileName.trim()}.${fileExtension}`
          : `${randomUUID()}.${fileExtension}`;
      const filePath = `${safePath}/${fileName}`;

      await this.objectStorage.uploadObject({
        bucket,
        key: filePath,
        body: file.buffer,
      });

      const publicUrl = `s3://${bucket}/${filePath}`;
      const newFileAsset = this.fileAssetRepository.create(publicUrl);
      const savedFileAsset = await this.fileAssetRepository.save(newFileAsset);

      return new StandardResponse<FileAsset>(
        true,
        '¡El archivo ha sido subido con éxito! 🎉',
        savedFileAsset,
        200,
      );
    } catch (error) {
      AppLogger.error('Error en el servicio de archivo', error);
      return new StandardResponse<FileAsset>(
        false,
        '¡Hubo un error al subir el archivo! 😢',
        null,
        500,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private getFileExtension(fileName: string): string {
    const parts = fileName.split('.');
    return parts.length > 1 ? parts.pop()! : 'bin';
  }
}
