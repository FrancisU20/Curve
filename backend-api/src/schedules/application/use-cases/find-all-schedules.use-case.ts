import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Schedule } from '../../entities/schedule.entity';
import {
  SCHEDULE_REPOSITORY,
  ScheduleRepositoryPort,
} from '../../domain/ports/schedule.repository.port';

@Injectable()
export class FindAllSchedulesUseCase {
  constructor(
    @Inject(SCHEDULE_REPOSITORY)
    private readonly scheduleRepository: ScheduleRepositoryPort,
  ) {}

  async execute(
    branchId?: string,
    exerciseTypeId?: string,
  ): Promise<StandardResponse<Schedule[]>> {
    try {
      const schedules = await this.scheduleRepository.findAll(
        branchId,
        exerciseTypeId,
      );

      return new StandardResponse<Schedule[]>(
        true,
        'Lista de horarios obtenida con éxito.',
        schedules,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        'Error interno al obtener los horarios.',
      );
    }
  }
}
