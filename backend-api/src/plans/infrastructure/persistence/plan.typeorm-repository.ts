import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Plan } from '../../entities/plan.entity';
import { PlanTypeAllocation } from '../../entities/plan-type-allocation.entity';
import {
  PlanAllocationInput,
  PlanRepositoryPort,
} from '../../domain/ports/plan.repository.port';

const PLAN_RELATIONS = ['tenant', 'allocations', 'allocations.exerciseType'];

@Injectable()
export class PlanTypeOrmRepository implements PlanRepositoryPort {
  constructor(
    @InjectRepository(Plan)
    private readonly repository: Repository<Plan>,
    @InjectRepository(PlanTypeAllocation)
    private readonly allocationRepository: Repository<PlanTypeAllocation>,
  ) {}

  create(plan: Partial<Plan>): Plan {
    return this.repository.create(plan);
  }

  save(plan: Partial<Plan>): Promise<Plan> {
    return this.repository.save(plan);
  }

  findAll(tenantId?: string): Promise<Plan[]> {
    return this.repository.find({
      where: tenantId ? { tenant: { id: tenantId } } : {},
      relations: PLAN_RELATIONS,
    });
  }

  findById(id: string): Promise<Plan | null> {
    return this.repository.findOne({
      where: { id },
      relations: PLAN_RELATIONS,
    });
  }

  update(plan: Plan, changes: Partial<Plan>): Promise<Plan> {
    return this.repository.save({ ...plan, ...changes });
  }

  async softRemove(plan: Plan): Promise<Plan> {
    return this.repository.softRemove(plan);
  }

  async replaceAllocations(
    planId: string,
    allocations: PlanAllocationInput[],
  ): Promise<PlanTypeAllocation[]> {
    // Los cupos por tipo son la "forma" vigente del plan, no un histórico
    // independiente (eso lo conserva UsersPlanTypeConsumption al momento de
    // la compra), así que reemplazarlos por completo en cada edición es
    // correcto: no necesitan borrado lógico propio.
    await this.allocationRepository.delete({ plan: { id: planId } as any });
    const rows = allocations.map((allocation) =>
      this.allocationRepository.create({
        plan: { id: planId } as Plan,
        exerciseType: allocation.exerciseTypeId
          ? ({ id: allocation.exerciseTypeId } as any)
          : null,
        classesCount: allocation.classesCount,
      }),
    );
    return this.allocationRepository.save(rows);
  }
}
