import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  SCHEDULE_REPOSITORY,
  ScheduleRepositoryPort,
} from '../../domain/ports/schedule.repository.port';

@Injectable()
export class RemoveScheduleUseCase {
  constructor(
    @Inject(SCHEDULE_REPOSITORY)
    private readonly scheduleRepository: ScheduleRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<null>> {
    try {
      const schedule = await this.scheduleRepository.findById(id);

      if (!schedule) {
        throw new NotFoundException('Horario no encontrado.');
      }

      await this.scheduleRepository.deleteById(id);

      return new StandardResponse<null>(
        true,
        'Horario eliminado con éxito.',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al eliminar el horario.',
      );
    }
  }
}
