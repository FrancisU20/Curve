import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdatePlanDto } from '../../dto/update-plan.dto';
import { Plan } from '../../entities/plan.entity';
import {
  PLAN_REPOSITORY,
  PlanRepositoryPort,
} from '../../domain/ports/plan.repository.port';
import { assertValidTypeAllocations } from '../validate-plan-type-allocations';

@Injectable()
export class UpdatePlanUseCase {
  constructor(
    @Inject(PLAN_REPOSITORY)
    private readonly planRepository: PlanRepositoryPort,
  ) {}

  async execute(
    id: string,
    updatePlanDto: UpdatePlanDto,
  ): Promise<StandardResponse<Plan>> {
    if (updatePlanDto.typeAllocations) {
      assertValidTypeAllocations(updatePlanDto.typeAllocations);
    }
    try {
      const plan = await this.planRepository.findById(id);

      if (!plan) {
        throw new NotFoundException('¡Plan no encontrado! 😱');
      }

      const { typeAllocations, tenantId, ...scalarChanges } = updatePlanDto;
      const changes: Partial<Plan> = { ...scalarChanges };
      if (tenantId) changes.tenant = { id: tenantId } as Tenant;

      await this.planRepository.update(plan, changes, typeAllocations);

      const updatedPlan = await this.planRepository.findById(id);

      return new StandardResponse<Plan>(
        true,
        '¡Plan actualizado! 🎉',
        updatedPlan,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al actualizar el plan', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al actualizar el plan! 😱',
      );
    }
  }
}
