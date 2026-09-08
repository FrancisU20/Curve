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
  findAll(
    @Query('userId') userId?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.usersNutritionalSheetsService.findAll(userId, tenantId);
  }

  // Debe ir antes de ':id' — si no, Nest lo captura como :id='latest'.
  // Reemplaza el antiguo GET /:id que interpretaba :id como userId, un
  // contrato ambiguo respecto de PATCH/DELETE (donde :id siempre fue id de
  // ficha).
  @Get('latest')
  findLatest(
    @Query('userId') userId: string,
    @Query('tenantId') tenantId: string,
  ) {
    return this.usersNutritionalSheetsService.findLatest(userId, tenantId);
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
