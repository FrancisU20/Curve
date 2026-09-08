import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';
import { Schedule } from './entities/schedule.entity';
import {
  CreateScheduleUseCase,
  FindAllSchedulesUseCase,
  FindScheduleUseCase,
  RemoveScheduleUseCase,
  UpdateScheduleUseCase,
} from './application/use-cases';

@Injectable()
export class SchedulesService {
  constructor(
    private readonly createScheduleUseCase: CreateScheduleUseCase,
    private readonly findAllSchedulesUseCase: FindAllSchedulesUseCase,
    private readonly findScheduleUseCase: FindScheduleUseCase,
    private readonly updateScheduleUseCase: UpdateScheduleUseCase,
    private readonly removeScheduleUseCase: RemoveScheduleUseCase,
  ) {}

  async create(
    createScheduleDto: CreateScheduleDto,
  ): Promise<StandardResponse<Schedule[]>> {
    return this.createScheduleUseCase.execute(createScheduleDto);
  }

  async findAll(
    branchId?: string,
    exerciseTypeId?: string,
  ): Promise<StandardResponse<Schedule[]>> {
    return this.findAllSchedulesUseCase.execute(branchId, exerciseTypeId);
  }

  async findOne(id: string): Promise<StandardResponse<Schedule>> {
    return this.findScheduleUseCase.execute(id);
  }

  async update(
    id: string,
    updateScheduleDto: UpdateScheduleDto,
  ): Promise<StandardResponse<Schedule>> {
    return this.updateScheduleUseCase.execute(id, updateScheduleDto);
  }

  async remove(id: string): Promise<StandardResponse<null>> {
    return this.removeScheduleUseCase.execute(id);
  }
}
