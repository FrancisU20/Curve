import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FileAsset } from '../../entities/file-asset.entity';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { FileAssetRepositoryPort } from '../../domain/ports/file-asset.repository.port';

@Injectable()
export class FileAssetTypeOrmRepository implements FileAssetRepositoryPort {
  constructor(
    @InjectRepository(FileAsset)
    private readonly fileAssetRepository: Repository<FileAsset>,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
  ) {}

  findTenantById(tenantId: string): Promise<Tenant | null> {
    return this.tenantRepository.findOne({ where: { id: tenantId } });
  }

  create(path: string, tenantId: string): FileAsset {
    return this.fileAssetRepository.create({
      path,
      tenant: { id: tenantId } as Tenant,
    });
  }

  save(fileAsset: FileAsset): Promise<FileAsset> {
    return this.fileAssetRepository.save(fileAsset);
  }

  async deleteById(id: string): Promise<void> {
    await this.fileAssetRepository.softDelete({ id });
  }
}
