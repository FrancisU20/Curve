import {
  Controller,
  Post,
  Body,
  UseInterceptors,
  UploadedFile,
  ValidationPipe,
} from '@nestjs/common';
import { Public } from 'src/auth/public.decorator';
import { FileAssetService } from './file-asset.service';
import { CreateFileAssetDto } from './dto/create-file-asset-dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { ParseJSONPipe } from 'src/common/pipes/parse-json-pipe';

@Controller('file-asset')
export class FileAssetController {
  constructor(private readonly fileAssetService: FileAssetService) {}

  @Public()
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async create(
    @UploadedFile() file: Express.Multer.File,
    @Body('data', ParseJSONPipe, ValidationPipe)
    createFileAssetDto: CreateFileAssetDto,
  ) {
    return await this.fileAssetService.create(createFileAssetDto, file);
  }
}
