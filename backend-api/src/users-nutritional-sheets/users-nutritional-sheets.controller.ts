import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import { UsersNutritionalSheetsService } from './users-nutritional-sheets.service';
import { CreateUsersNutritionalSheetDto } from './dto/create-users-nutritional-sheet.dto';
import { UpdateUsersNutritionalSheetDto } from './dto/update-users-nutritional-sheet.dto';

@Controller('users-nutritional-sheets')
export class UsersNutritionalSheetsController {
  constructor(
    private readonly usersNutritionalSheetsService: UsersNutritionalSheetsService,
  ) {}

  @Post()
  create(
    @Body() createUsersNutritionalSheetDto: CreateUsersNutritionalSheetDto,
  ) {
    return this.usersNutritionalSheetsService.create(
      createUsersNutritionalSheetDto,
    );
  }

  @Get()
  findAll(@Query('userId') userId?: string) {
    return this.usersNutritionalSheetsService.findAll(userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersNutritionalSheetsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateUsersNutritionalSheetDto: UpdateUsersNutritionalSheetDto,
  ) {
    return this.usersNutritionalSheetsService.update(
      id,
      updateUsersNutritionalSheetDto,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.usersNutritionalSheetsService.remove(id);
  }
}
