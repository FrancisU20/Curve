import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Plan } from '../../entities/plan.entity';
import {
  PLAN_REPOSITORY,
  PlanRepositoryPort,
} from '../../domain/ports/plan.repository.port';

@Injectable()
export class FindAllPlansUseCase {
  constructor(
    @Inject(PLAN_REPOSITORY)
    private readonly planRepository: PlanRepositoryPort,
  ) {}

  async execute(tenantId?: string): Promise<StandardResponse<Plan[]>> {
    try {
      const plans = await this.planRepository.findAll(tenantId);
      return new StandardResponse<Plan[]>(
        true,
        '¡Planes encontrados con exito! 🎉',
        plans,
        HttpStatus.OK,
      );
    } catch {
      throw new InternalServerErrorException(
        '¡Hubo un error al buscar los planes! 😱',
      );
    }
  }
}
