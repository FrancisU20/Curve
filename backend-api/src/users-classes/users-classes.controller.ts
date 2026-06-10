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
import { UsersClassesService } from './users-classes.service';
import { CreateUsersClassDto } from './dto/create-users-class.dto';
import { UpdateUsersClassDto } from './dto/update-users-class.dto';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserClassStatus } from 'src/common/constants/status.enum';

@Controller('users-classes')
export class UsersClassesController {
  constructor(private readonly usersClassesService: UsersClassesService) {}

  @Post()
  async create(@Body() createUserClassDto: CreateUsersClassDto) {
    return await this.usersClassesService.create(createUserClassDto);
  }

  @Get()
  async findAll(
    @Query('userId') userId?: string,
    @Query('classId') classId?: string,
    @Query('status') status?: UserClassStatus,
    @Query('startAt') startAt?: string,
  ): Promise<StandardResponse<any>> {
    return await this.usersClassesService.findAll(
      userId,
      status,
      startAt,
      classId,
    );
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<StandardResponse<any>> {
    return await this.usersClassesService.findOne(id);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUserClassDto: UpdateUsersClassDto,
  ): Promise<StandardResponse<any>> {
    return await this.usersClassesService.update(id, updateUserClassDto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string): Promise<StandardResponse<any>> {
    return await this.usersClassesService.remove(id);
  }
}
