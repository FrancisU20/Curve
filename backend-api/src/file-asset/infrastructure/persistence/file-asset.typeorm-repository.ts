import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FileAsset } from '../../entities/file-asset.entity';
import { FileAssetRepositoryPort } from '../../domain/ports/file-asset.repository.port';

@Injectable()
export class FileAssetTypeOrmRepository implements FileAssetRepositoryPort {
  constructor(
    @InjectRepository(FileAsset)
    private readonly fileAssetRepository: Repository<FileAsset>,
  ) {}

  create(path: string): FileAsset {
    return this.fileAssetRepository.create({ path });
  }

  save(fileAsset: FileAsset): Promise<FileAsset> {
    return this.fileAssetRepository.save(fileAsset);
  }

  async deleteById(id: string): Promise<void> {
    await this.fileAssetRepository.delete({ id });
  }
}
