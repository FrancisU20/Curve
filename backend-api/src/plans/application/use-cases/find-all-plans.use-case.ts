import { HttpStatus, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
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

  async execute(): Promise<StandardResponse<Plan[]>> {
    try {
      const plans = await this.planRepository.findAll();

      if (!plans.length) {
        throw new NotFoundException('¡No se encontraron planes! 😱');
      }

      return new StandardResponse<Plan[]>(
        true,
        '¡Planes encontrados con exito! 🎉',
        plans,
        HttpStatus.OK,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('¡Hubo un error al buscar los planes! 😱');
    }
  }
}
