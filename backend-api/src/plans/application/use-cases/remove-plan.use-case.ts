import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Plan } from '../../entities/plan.entity';
import {
  PLAN_REPOSITORY,
  PlanRepositoryPort,
} from '../../domain/ports/plan.repository.port';

@Injectable()
export class RemovePlanUseCase {
  constructor(
    @Inject(PLAN_REPOSITORY)
    private readonly planRepository: PlanRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<Plan>> {
    try {
      const plan = await this.planRepository.findById(id);

      if (!plan) {
        throw new NotFoundException('¡Plan no encontrado! 😱');
      }

      await this.planRepository.softRemove(plan);

      return new StandardResponse<Plan>(true, '¡Plan eliminado! 🎉', plan, 200);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        '¡Hubo un error al eliminar el plan! 😱',
      );
    }
  }
}
