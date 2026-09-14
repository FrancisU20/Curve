import { Module } from '@nestjs/common';
import { FileAssetService } from './file-asset.service';
import { FileAssetController } from './file-asset.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FileAsset } from './entities/file-asset.entity';
import { User } from 'src/users/entities/user.entity';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { FILE_ASSET_REPOSITORY } from './domain/ports/file-asset.repository.port';
import { OBJECT_STORAGE } from './domain/ports/object-storage.port';
import { CreateFileAssetUseCase } from './application/use-cases';
import { FileAssetTypeOrmRepository } from './infrastructure/persistence/file-asset.typeorm-repository';
import { S3ObjectStorageAdapter } from './infrastructure/storage/s3-object-storage.adapter';

@Module({
  imports: [TypeOrmModule.forFeature([FileAsset, User, Tenant])],
  controllers: [FileAssetController],
  providers: [
    FileAssetService,
    CreateFileAssetUseCase,
    {
      provide: FILE_ASSET_REPOSITORY,
      useClass: FileAssetTypeOrmRepository,
    },
    {
      provide: OBJECT_STORAGE,
      useClass: S3ObjectStorageAdapter,
    },
  ],
})
export class FileAssetModule {}
