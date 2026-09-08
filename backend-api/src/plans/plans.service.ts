import { Injectable } from '@nestjs/common';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { Plan } from './entities/plan.entity';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  CreatePlanUseCase,
  FindAllPlansUseCase,
  FindPlanUseCase,
  RemovePlanUseCase,
  UpdatePlanUseCase,
} from './application/use-cases';

@Injectable()
export class PlansService {
  constructor(
    private readonly createPlanUseCase: CreatePlanUseCase,
    private readonly findAllPlansUseCase: FindAllPlansUseCase,
    private readonly findPlanUseCase: FindPlanUseCase,
    private readonly updatePlanUseCase: UpdatePlanUseCase,
    private readonly removePlanUseCase: RemovePlanUseCase,
  ) {}

  async create(createPlanDto: CreatePlanDto): Promise<StandardResponse<Plan>> {
    return this.createPlanUseCase.execute(createPlanDto);
  }

  async findAll(tenantId?: string): Promise<StandardResponse<Plan[]>> {
    return this.findAllPlansUseCase.execute(tenantId);
  }

  async findOne(id: string): Promise<StandardResponse<Plan>> {
    return this.findPlanUseCase.execute(id);
  }

  async update(
    id: string,
    updatePlanDto: UpdatePlanDto,
  ): Promise<StandardResponse<Plan>> {
    return this.updatePlanUseCase.execute(id, updatePlanDto);
  }

  async remove(id: string): Promise<StandardResponse<Plan>> {
    return this.removePlanUseCase.execute(id);
  }
}
