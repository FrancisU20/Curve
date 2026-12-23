import { BadRequestException } from '@nestjs/common';
import { Plan } from 'src/plans/entities/plan.entity';
import { UsersPlanRepositoryPort } from '../domain/ports/users-plan.repository.port';

export async function findAssignablePlan(
  usersPlanRepository: UsersPlanRepositoryPort,
  planId: string,
): Promise<Plan> {
  const plan = await usersPlanRepository.findPlanById(planId);

  if (!plan) {
    throw new BadRequestException('¡El plan seleccionado no existe! 😱');
  }
  if (!plan.allocations?.length) {
    throw new BadRequestException(
      '¡El plan seleccionado no tiene tipos de ejercicio configurados! 😱',
    );
  }
  return plan;
}
