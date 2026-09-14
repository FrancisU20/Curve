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
import { Roles } from 'src/auth/roles.decorator';
import { RequireTenantMember } from 'src/auth/tenant-member.decorator';
import { assertSelfOrAdmin } from 'src/auth/ownership.helper';
import { DatabaseAuthorizedRequest } from 'src/auth/authenticated-request';
import { UsersClassesService } from './users-classes.service';
import { CreateUsersClassDto } from './dto/create-users-class.dto';
import { UpdateUsersClassDto } from './dto/update-users-class.dto';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserClassStatus } from 'src/common/constants/status.enum';

@Controller('users-classes')
@RequireTenantMember()
@UseGuards(RolesGuard)
export class UsersClassesController {
  constructor(private readonly usersClassesService: UsersClassesService) {}

  // Autoservicio: una clienta agenda para sí misma. No existe hoy un flujo
  // de admin agendando en nombre de otra, pero se permite por si aparece.
  @Post()
  async create(
    @Body() createUserClassDto: CreateUsersClassDto,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    assertSelfOrAdmin(req, createUserClassDto.userId);
    return await this.usersClassesService.create(createUserClassDto);
  }

  // Sin userId, esto lista TODAS las reservas del tenant (roster) — solo
  // admin. Con userId, autoservicio (self-or-admin).
  @Get()
  async findAll(
    @Req() req: DatabaseAuthorizedRequest,
    @Query('userId') userId?: string,
    @Query('classId') classId?: string,
    @Query('status') status?: UserClassStatus,
    @Query('startAt') startAt?: string,
  ): Promise<StandardResponse<any>> {
    if (userId) {
      assertSelfOrAdmin(req, userId);
    } else if (!req.user.databaseRoles.includes('admin')) {
      throw new ForbiddenException(
        'Debes indicar userId para consultar tus propias reservas.',
      );
    }
    return await this.usersClassesService.findAll(
      userId,
      status,
      startAt,
      classId,
    );
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: DatabaseAuthorizedRequest,
  ): Promise<StandardResponse<any>> {
    const result = await this.usersClassesService.findOne(id);
    assertSelfOrAdmin(req, (result.data as any)?.user?.id);
    return result;
  }

  // Autoservicio: cancelar la propia reserva (status=X). Un admin también
  // puede cancelar en nombre de una clienta.
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUserClassDto: UpdateUsersClassDto,
    @Req() req: DatabaseAuthorizedRequest,
  ): Promise<StandardResponse<any>> {
    const existing = await this.usersClassesService.findOne(id);
    assertSelfOrAdmin(req, (existing.data as any)?.user?.id);
    return await this.usersClassesService.update(id, updateUserClassDto);
  }

  // Sin uso hoy desde ningún frontend (queda solo para mantenimiento) — se
  // restringe a admin por ser destructivo.
  @Delete(':id')
  @Roles('admin')
  async remove(@Param('id') id: string): Promise<StandardResponse<any>> {
    return await this.usersClassesService.remove(id);
  }
}
