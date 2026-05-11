import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePlanDto } from '../../dto/create-plan.dto';
import { UpdatePlanDto } from '../../dto/update-plan.dto';
import { Plan } from '../../entities/plan.entity';
import { PlanRepositoryPort } from '../../domain/ports/plan.repository.port';

@Injectable()
export class PlanTypeOrmRepository implements PlanRepositoryPort {
  constructor(
    @InjectRepository(Plan)
    private readonly repository: Repository<Plan>,
  ) {}

  create(plan: CreatePlanDto): Plan {
    return this.repository.create(plan);
  }

  save(plan: Partial<Plan>): Promise<Plan> {
    return this.repository.save(plan);
  }

  findAll(): Promise<Plan[]> {
    return this.repository.find();
  }

  findById(id: string): Promise<Plan | null> {
    return this.repository.findOne({ where: { id } });
  }

  update(plan: Plan, changes: UpdatePlanDto): Promise<Plan> {
    return this.repository.save({
      ...plan,
      ...changes,
    });
  }

  remove(plan: Plan): Promise<Plan> {
    return this.repository.remove(plan);
  }
}
