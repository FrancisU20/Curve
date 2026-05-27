import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Plan } from '../../entities/plan.entity';
import { PlanRepositoryPort } from '../../domain/ports/plan.repository.port';

@Injectable()
export class PlanTypeOrmRepository implements PlanRepositoryPort {
  constructor(
    @InjectRepository(Plan)
    private readonly repository: Repository<Plan>,
  ) {}

  create(plan: Partial<Plan>): Plan {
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

  update(plan: Plan, changes: Partial<Plan>): Promise<Plan> {
    return this.repository.save({ ...plan, ...changes });
  }

  remove(plan: Plan): Promise<Plan> {
    return this.repository.remove(plan);
  }
}
