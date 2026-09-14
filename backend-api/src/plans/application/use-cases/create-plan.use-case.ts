import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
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
      const newPlan = this.planRepository.create({
        tenant: { id: createPlanDto.tenantId } as any,
        name: createPlanDto.name,
        description: createPlanDto.description,
        basePrice: createPlanDto.basePrice,
        pricePerClass: createPlanDto.pricePerClass,
        classesValidityPeriod: createPlanDto.classesValidityPeriod,
      });
      const savedPlan = await this.planRepository.save(newPlan);

      await this.planRepository.replaceAllocations(
        savedPlan.id,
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
    } catch {
      throw new InternalServerErrorException(
        '¡Hubo un error al crear el plan! 😱',
      );
    }
  }
}
