import { FileAsset } from '../../entities/file-asset.entity';
import { Tenant } from 'src/tenants/entities/tenant.entity';

export const FILE_ASSET_REPOSITORY = Symbol('FILE_ASSET_REPOSITORY');

export interface FileAssetRepositoryPort {
  findTenantById(tenantId: string): Promise<Tenant | null>;
  create(path: string, tenantId: string): FileAsset;
  save(fileAsset: FileAsset): Promise<FileAsset>;
  deleteById(id: string): Promise<void>;
}
