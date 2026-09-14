import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ForbiddenException,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from 'src/auth/roles.guard';
import { RequireTenantMember } from 'src/auth/tenant-member.decorator';
import { assertSelfOrAdmin } from 'src/auth/ownership.helper';
import { DatabaseAuthorizedRequest } from 'src/auth/authenticated-request';
import { UsersNutritionalSheetsService } from './users-nutritional-sheets.service';
import { CreateUsersNutritionalSheetDto } from './dto/create-users-nutritional-sheet.dto';
import { UpdateUsersNutritionalSheetDto } from './dto/update-users-nutritional-sheet.dto';

@Controller('users-nutritional-sheets')
@RequireTenantMember()
@UseGuards(RolesGuard)
export class UsersNutritionalSheetsController {
  constructor(
    private readonly usersNutritionalSheetsService: UsersNutritionalSheetsService,
  ) {}

  // Autoservicio: la clienta llena su propia ficha.
  @Post()
  create(
    @Body() createUsersNutritionalSheetDto: CreateUsersNutritionalSheetDto,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    assertSelfOrAdmin(req, createUsersNutritionalSheetDto.userId);
    return this.usersNutritionalSheetsService.create(
      createUsersNutritionalSheetDto,
    );
  }

  // Sin userId, lista TODAS las fichas del tenant — solo admin.
  @Get()
  findAll(
    @Req() req: DatabaseAuthorizedRequest,
    @Query('userId') userId?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    if (userId) {
      assertSelfOrAdmin(req, userId);
    } else if (!req.user.databaseRoles.includes('admin')) {
      throw new ForbiddenException(
        'Debes indicar userId para consultar tu propia ficha.',
      );
    }
    return this.usersNutritionalSheetsService.findAll(userId, tenantId);
  }

  @Get('latest')
  findLatest(
    @Query('userId') userId: string,
    @Query('tenantId') tenantId: string,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    assertSelfOrAdmin(req, userId);
    return this.usersNutritionalSheetsService.findLatest(userId, tenantId);
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    const result = await this.usersNutritionalSheetsService.findOne(id);
    assertSelfOrAdmin(req, (result.data as any)?.user?.id);
    return result;
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUsersNutritionalSheetDto: UpdateUsersNutritionalSheetDto,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    const existing = await this.usersNutritionalSheetsService.findOne(id);
    assertSelfOrAdmin(req, (existing.data as any)?.user?.id);
    return this.usersNutritionalSheetsService.update(
      id,
      updateUsersNutritionalSheetDto,
    );
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: DatabaseAuthorizedRequest) {
    const existing = await this.usersNutritionalSheetsService.findOne(id);
    assertSelfOrAdmin(req, (existing.data as any)?.user?.id);
    return this.usersNutritionalSheetsService.remove(id);
  }
}
