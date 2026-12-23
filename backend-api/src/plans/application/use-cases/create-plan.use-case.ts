import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreatePlanDto } from '../../dto/create-plan.dto';
import { Plan } from '../../entities/plan.entity';
import {
  PLAN_REPOSITORY,
  PlanRepositoryPort,
} from '../../domain/ports/plan.repository.port';
import { assertValidTypeAllocations } from '../validate-plan-type-allocations';

@Injectable()
export class CreatePlanUseCase {
  constructor(
    @Inject(PLAN_REPOSITORY)
    private readonly planRepository: PlanRepositoryPort,
  ) {}

  async execute(createPlanDto: CreatePlanDto): Promise<StandardResponse<Plan>> {
    assertValidTypeAllocations(createPlanDto.typeAllocations);
    try {
      const savedPlan = await this.planRepository.create(
        {
          tenant: { id: createPlanDto.tenantId } as Tenant,
          name: createPlanDto.name,
          description: createPlanDto.description,
          basePrice: createPlanDto.basePrice,
          pricePerClass: createPlanDto.pricePerClass,
          classesValidityPeriod: createPlanDto.classesValidityPeriod,
        },
        createPlanDto.typeAllocations,
      );

      const planWithAllocations = await this.planRepository.findById(
        savedPlan.id,
      );

      return new StandardResponse<Plan>(
        true,
        '¡El plan ha sido creado con éxito! 🎉',
        planWithAllocations,
        HttpStatus.CREATED,
      );
    } catch (error) {
      AppLogger.error('Error al crear el plan', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al crear el plan! 😱',
      );
    }
  }
}
