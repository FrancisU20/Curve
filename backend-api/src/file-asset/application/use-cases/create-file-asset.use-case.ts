import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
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

const REGISTRATION_FOLDER = 'clients-photos';

@Injectable()
export class CreateFileAssetUseCase {
  constructor(
    @Inject(FILE_ASSET_REPOSITORY)
    private readonly fileAssetRepository: FileAssetRepositoryPort,
    @Inject(OBJECT_STORAGE)
    private readonly objectStorage: ObjectStoragePort,
  ) {}

  private static readonly ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
  ]);

  async execute(
    createFileAssetDto: CreateFileAssetDto,
    file: Express.Multer.File,
    hasSession: boolean,
  ): Promise<StandardResponse<FileAsset>> {
    try {
      if (!file?.buffer) {
        throw new BadRequestException(
          'El archivo subido no es válido, seleccione un nuevo archivo e intente nuevamente. 😢',
        );
      }

      if (!CreateFileAssetUseCase.ALLOWED_MIME_TYPES.has(file.mimetype)) {
        throw new BadRequestException(
          `Tipo de archivo no permitido: ${file.mimetype}`,
        );
      }

      const safePath = (createFileAssetDto.path ?? '')
        .replace(/\.\./g, '')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');
      if (!hasSession && !this.isRegistrationFolder(safePath)) {
        throw new UnauthorizedException(
          'Tu sesión ha expirado. Vuelve a iniciar sesión para subir el archivo.',
        );
      }

      const tenant = await this.fileAssetRepository.findTenantById(
        createFileAssetDto.tenantId,
      );
      if (!tenant) {
        throw new BadRequestException('El tenant indicado no existe.');
      }

      const bucket = process.env.AWS_BUCKET_NAME!;
      const fileExtension = this.getFileExtension(file.originalname);
      const fileName =
        createFileAssetDto.fileName && createFileAssetDto.fileName.trim()
          ? `${createFileAssetDto.fileName.trim()}.${fileExtension}`
          : `${randomUUID()}.${fileExtension}`;
      // Prefijo del tenant en la ruta: sin esto, dos empresas con el mismo
      // patrón de carpeta (ej. "clients-payments/{dni}") podrían chocar o
      // exponer archivos de una empresa a la otra.
      const filePath = `${tenant.code}/${safePath}/${fileName}`;

      // Persist to DB first so S3 orphans never occur — if S3 fails we delete the record
      const publicUrl = `s3://${bucket}/${filePath}`;
      const newFileAsset = this.fileAssetRepository.create(
        publicUrl,
        createFileAssetDto.tenantId,
      );
      const savedFileAsset = await this.fileAssetRepository.save(newFileAsset);

      try {
        await this.objectStorage.uploadObject({
          bucket,
          key: filePath,
          body: file.buffer,
        });
      } catch (uploadError) {
        await this.fileAssetRepository.deleteById(savedFileAsset.id);
        throw uploadError;
      }

      return new StandardResponse<FileAsset>(
        true,
        '¡El archivo ha sido subido con éxito! 🎉',
        savedFileAsset,
        200,
      );
    } catch (error) {
      AppLogger.error('Error en el servicio de archivo', error);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new InternalServerErrorException(
        '¡Hubo un error al subir el archivo! 😢',
      );
    }
  }

  private isRegistrationFolder(safePath: string): boolean {
    return safePath.split('/')[0] === REGISTRATION_FOLDER;
  }

  private getFileExtension(fileName: string): string {
    const parts = fileName.split('.');
    return parts.length > 1 ? parts.pop()! : 'bin';
  }
}
