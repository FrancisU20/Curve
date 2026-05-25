import { FileAsset } from '../../entities/file-asset.entity';

export const FILE_ASSET_REPOSITORY = Symbol('FILE_ASSET_REPOSITORY');

export interface FileAssetRepositoryPort {
  create(path: string): FileAsset;
  save(fileAsset: FileAsset): Promise<FileAsset>;
  deleteById(id: string): Promise<void>;
}
