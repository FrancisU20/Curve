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
import { UsersPlansService } from './users-plans.service';
import { CreateUsersPlanDto } from './dto/create-users-plan.dto';
import { UpdateUsersPlanDto } from './dto/update-users-plan.dto';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserPlanStatus } from 'src/common/constants/status.enum';

@Controller('users-plans')
@RequireTenantMember()
@UseGuards(RolesGuard)
export class UsersPlansController {
  constructor(private readonly usersPlansService: UsersPlansService) {}

  // Autoservicio: una clienta compra su propio plan (userId = ella misma).
  // Un admin puede crear en nombre de otra (ej. plan regalado, origin
  // COMPLIMENTARY) — de ahí que esto no sea @Roles('admin') puro.
  @Post()
  async create(
    @Body() createUsersPlanDto: CreateUsersPlanDto,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    assertSelfOrAdmin(req, createUsersPlanDto.userId);
    return this.usersPlansService.create(createUsersPlanDto);
  }

  // Sin userId, esto lista TODOS los planes del tenant — solo admin. Con
  // userId, es autoservicio (self-or-admin).
  @Get()
  async findAll(
    @Req() req: DatabaseAuthorizedRequest,
    @Query('status') status?: UserPlanStatus,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('userId') userId?: string,
    @Query('tenantId') tenantId?: string,
  ): Promise<StandardResponse<any>> {
    if (userId) {
      assertSelfOrAdmin(req, userId);
    } else if (!req.user.databaseRoles.includes('admin')) {
      throw new ForbiddenException(
        'Debes indicar userId para consultar tus propios planes.',
      );
    }
    return this.usersPlansService.findAll(
      status,
      startDate,
      endDate,
      userId,
      tenantId,
    );
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    const result = await this.usersPlansService.findOne(id);
    assertSelfOrAdmin(req, (result.data as any)?.user?.id);
    return result;
  }

  // Activar/desactivar/cambiar plan es administración.
  @Patch(':id')
  @Roles('admin')
  async update(
    @Param('id') id: string,
    @Body() updateUsersPlanDto: UpdateUsersPlanDto,
  ) {
    return this.usersPlansService.update(id, updateUsersPlanDto);
  }

  @Delete(':id')
  @Roles('admin')
  async remove(@Param('id') id: string) {
    return this.usersPlansService.remove(id);
  }
}
