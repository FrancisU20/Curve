import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ValidationPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { OptionalRecentSessionGuard } from 'src/auth/optional-recent-session.guard';
import { Public } from 'src/auth/public.decorator';
import { FileAssetService } from './file-asset.service';
import { CreateFileAssetDto } from './dto/create-file-asset-dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { ParseJSONPipe } from 'src/common/pipes/parse-json-pipe';

@Controller('file-asset')
export class FileAssetController {
  constructor(private readonly fileAssetService: FileAssetService) {}

  @Public()
  @UseGuards(OptionalRecentSessionGuard)
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async create(
    @UploadedFile() file: Express.Multer.File,
    @Body('data', ParseJSONPipe, ValidationPipe)
    createFileAssetDto: CreateFileAssetDto,
    @Req() request: Request,
  ) {
    return await this.fileAssetService.create(
      createFileAssetDto,
      file,
      Boolean(request.user),
    );
  }
}
