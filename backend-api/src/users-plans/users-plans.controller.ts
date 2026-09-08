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
import { UsersPlansService } from './users-plans.service';
import { CreateUsersPlanDto } from './dto/create-users-plan.dto';
import { UpdateUsersPlanDto } from './dto/update-users-plan.dto';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserPlanStatus } from 'src/common/constants/status.enum';

@Controller('users-plans')
export class UsersPlansController {
  constructor(private readonly usersPlansService: UsersPlansService) {}

  @Post()
  async create(@Body() createUsersPlanDto: CreateUsersPlanDto) {
    return this.usersPlansService.create(createUsersPlanDto);
  }

  @Get()
  async findAll(
    @Query('status') status?: UserPlanStatus,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('userId') userId?: string,
    @Query('tenantId') tenantId?: string,
  ): Promise<StandardResponse<any>> {
    return this.usersPlansService.findAll(
      status,
      startDate,
      endDate,
      userId,
      tenantId,
    );
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.usersPlansService.findOne(id);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUsersPlanDto: UpdateUsersPlanDto,
  ) {
    return this.usersPlansService.update(id, updateUsersPlanDto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.usersPlansService.remove(id);
  }
}
