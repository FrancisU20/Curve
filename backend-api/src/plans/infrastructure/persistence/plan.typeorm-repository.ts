import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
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
  ) {}

  create(
    plan: Partial<Plan>,
    allocations: PlanAllocationInput[],
  ): Promise<Plan> {
    return this.repository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Plan);
      const savedPlan = await repository.save(repository.create(plan));
      await this.saveAllocations(manager, savedPlan.id, allocations);
      return savedPlan;
    });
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

  update(
    plan: Plan,
    changes: Partial<Plan>,
    allocations?: PlanAllocationInput[],
  ): Promise<Plan> {
    return this.repository.manager.transaction(async (manager) => {
      const updated = await manager
        .getRepository(Plan)
        .save({ id: plan.id, ...changes });
      if (allocations) {
        // Los cupos por tipo son la "forma" vigente del plan, no un histórico
        // independiente (eso lo conserva UsersPlanTypeConsumption al momento de
        // la compra), así que reemplazarlos por completo en cada edición es
        // correcto: no necesitan borrado lógico propio.
        await manager
          .getRepository(PlanTypeAllocation)
          .delete({ plan: { id: plan.id } });
        await this.saveAllocations(manager, plan.id, allocations);
      }
      return updated;
    });
  }

  async softRemove(plan: Plan): Promise<Plan> {
    return this.repository.softRemove(plan);
  }

  private async saveAllocations(
    manager: EntityManager,
    planId: string,
    allocations: PlanAllocationInput[],
  ): Promise<void> {
    const repository = manager.getRepository(PlanTypeAllocation);
    await repository.save(
      allocations.map(({ exerciseTypeId, classesCount }) =>
        repository.create({
          plan: { id: planId },
          exerciseType: exerciseTypeId ? { id: exerciseTypeId } : null,
          classesCount,
        }),
      ),
    );
  }
}
