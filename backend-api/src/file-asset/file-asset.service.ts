import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateFileAssetDto } from './dto/create-file-asset-dto';
import { FileAsset } from './entities/file-asset.entity';
import { CreateFileAssetUseCase } from './application/use-cases';

@Injectable()
export class FileAssetService {
  constructor(
    private readonly createFileAssetUseCase: CreateFileAssetUseCase,
  ) {}

  async create(
    createFileAssetDto: CreateFileAssetDto,
    file: Express.Multer.File,
    hasSession: boolean,
  ): Promise<StandardResponse<FileAsset>> {
    return this.createFileAssetUseCase.execute(
      createFileAssetDto,
      file,
      hasSession,
    );
  }
}
