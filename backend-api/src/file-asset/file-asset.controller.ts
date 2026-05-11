import {
  Controller,
  Post,
  Body,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileAssetService } from './file-asset.service';
import { CreateFileAssetDto } from './dto/create-file-asset-dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { ParseJSONPipe } from 'src/common/pipes/parse-json-pipe';

@Controller('file-asset')
export class FileAssetController {
  constructor(private readonly fileAssetService: FileAssetService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async create(
    @UploadedFile() file: Express.Multer.File,
    @Body('data', ParseJSONPipe) createFileAssetDto: CreateFileAssetDto,
  ) {
    return await this.fileAssetService.create(createFileAssetDto, file);
  }
}
