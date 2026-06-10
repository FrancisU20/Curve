import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Schedule } from '../../entities/schedule.entity';
import {
  SCHEDULE_REPOSITORY,
  ScheduleRepositoryPort,
} from '../../domain/ports/schedule.repository.port';

@Injectable()
export class FindScheduleUseCase {
  constructor(
    @Inject(SCHEDULE_REPOSITORY)
    private readonly scheduleRepository: ScheduleRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<Schedule>> {
    try {
      const schedule = await this.scheduleRepository.findById(id);

      if (!schedule) {
        throw new NotFoundException('Horario no encontrado.');
      }

      return new StandardResponse<Schedule>(
        true,
        'Horario obtenido con éxito.',
        schedule,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al obtener el horario.',
      );
    }
  }
}
