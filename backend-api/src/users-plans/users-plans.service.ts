import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserPlanStatus } from 'src/common/constants/status.enum';
import { CreateUsersPlanDto } from './dto/create-users-plan.dto';
import { UpdateUsersPlanDto } from './dto/update-users-plan.dto';
import { UsersPlan } from './entities/users-plan.entity';
import {
  CreateUsersPlanUseCase,
  FindAllUsersPlansUseCase,
  FindUsersPlanUseCase,
  RemoveUsersPlanUseCase,
  UpdateUsersPlanUseCase,
} from './application/use-cases';

@Injectable()
export class UsersPlansService {
  constructor(
    private readonly createUsersPlanUseCase: CreateUsersPlanUseCase,
    private readonly findAllUsersPlansUseCase: FindAllUsersPlansUseCase,
    private readonly findUsersPlanUseCase: FindUsersPlanUseCase,
    private readonly updateUsersPlanUseCase: UpdateUsersPlanUseCase,
    private readonly removeUsersPlanUseCase: RemoveUsersPlanUseCase,
  ) {}

  async create(
    createUsersPlanDto: CreateUsersPlanDto,
  ): Promise<StandardResponse<UsersPlan>> {
    return this.createUsersPlanUseCase.execute(createUsersPlanDto);
  }

  async findAll(
    status?: UserPlanStatus,
    startDate?: string,
    endDate?: string,
    userId?: string,
    tenantId?: string,
  ): Promise<StandardResponse<UsersPlan[]>> {
    return this.findAllUsersPlansUseCase.execute(
      status,
      startDate,
      endDate,
      userId,
      tenantId,
    );
  }

  async findOne(id: string): Promise<StandardResponse<UsersPlan>> {
    return this.findUsersPlanUseCase.execute(id);
  }

  async update(
    id: string,
    updateUsersPlanDto: UpdateUsersPlanDto,
  ): Promise<StandardResponse<UsersPlan>> {
    return this.updateUsersPlanUseCase.execute(id, updateUsersPlanDto);
  }

  async remove(id: string): Promise<StandardResponse<UsersPlan>> {
    return this.removeUsersPlanUseCase.execute(id);
  }
}
