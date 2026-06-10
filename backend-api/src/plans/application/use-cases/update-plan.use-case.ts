import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdatePlanDto } from '../../dto/update-plan.dto';
import { Plan } from '../../entities/plan.entity';
import {
  PLAN_REPOSITORY,
  PlanRepositoryPort,
} from '../../domain/ports/plan.repository.port';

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
    try {
      const plan = await this.planRepository.findById(id);

      if (!plan) {
        throw new NotFoundException('¡Plan no encontrado! 😱');
      }

      const updatedPlan = await this.planRepository.update(plan, updatePlanDto);

      return new StandardResponse<Plan>(
        true,
        '¡Plan actualizado! 🎉',
        updatedPlan,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        '¡Hubo un error al actualizar el plan! 😱',
      );
    }
  }
}
