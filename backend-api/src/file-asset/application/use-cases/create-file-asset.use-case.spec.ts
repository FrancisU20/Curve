import { InternalServerErrorException } from '@nestjs/common';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { FileAssetRepositoryPort } from '../../domain/ports/file-asset.repository.port';
import { FileAsset } from '../../entities/file-asset.entity';
import { CreateFileAssetUseCase } from './create-file-asset.use-case';

describe('CreateFileAssetUseCase', () => {
  it('execute_StorageFails_RejectsAndRemovesTheRecord', async () => {
    const savedFileAsset = { id: 'file-1' } as FileAsset;
    const deleteById = jest.fn().mockResolvedValue(undefined);
    const repository: FileAssetRepositoryPort = {
      findTenantById: jest.fn().mockResolvedValue({ code: 'curve' } as Tenant),
      create: jest.fn().mockReturnValue(savedFileAsset),
      save: jest.fn().mockResolvedValue(savedFileAsset),
      deleteById,
    };
    const useCase = new CreateFileAssetUseCase(repository, {
      uploadObject: jest.fn().mockRejectedValue(new Error('storage down')),
    });

    const upload = useCase.execute(
      { path: 'clients-photos', tenantId: 'tenant-1' },
      {
        buffer: Buffer.from('photo'),
        mimetype: 'image/jpeg',
        originalname: 'photo.jpg',
      } as Express.Multer.File,
      false,
    );

    await expect(upload).rejects.toThrow(InternalServerErrorException);
    expect(deleteById).toHaveBeenCalledWith('file-1');
  });
});
