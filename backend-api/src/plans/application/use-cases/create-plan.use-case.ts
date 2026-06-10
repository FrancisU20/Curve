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

@Injectable()
export class CreatePlanUseCase {
  constructor(
    @Inject(PLAN_REPOSITORY)
    private readonly planRepository: PlanRepositoryPort,
  ) {}

  async execute(createPlanDto: CreatePlanDto): Promise<StandardResponse<Plan>> {
    try {
      const newPlan = this.planRepository.create(createPlanDto);
      const savedPlan = await this.planRepository.save(newPlan);

      return new StandardResponse<Plan>(
        true,
        '¡El plan ha sido creado con éxito! 🎉',
        savedPlan,
        HttpStatus.CREATED,
      );
    } catch {
      throw new InternalServerErrorException(
        '¡Hubo un error al crear el plan! 😱',
      );
    }
  }
}
