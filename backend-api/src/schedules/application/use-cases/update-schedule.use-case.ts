import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateScheduleDto } from '../../dto/update-schedule.dto';
import { Schedule } from '../../entities/schedule.entity';
import {
  SCHEDULE_REPOSITORY,
  ScheduleRepositoryPort,
} from '../../domain/ports/schedule.repository.port';

@Injectable()
export class UpdateScheduleUseCase {
  constructor(
    @Inject(SCHEDULE_REPOSITORY)
    private readonly scheduleRepository: ScheduleRepositoryPort,
  ) {}

  async execute(
    id: string,
    updateScheduleDto: UpdateScheduleDto,
  ): Promise<StandardResponse<Schedule>> {
    try {
      const schedule = await this.scheduleRepository.findById(id);

      if (!schedule) {
        throw new NotFoundException('Horario no encontrado.');
      }

      const existingSchedule =
        await this.scheduleRepository.findByStartHourAndDayCategory(
          updateScheduleDto.startHour,
          updateScheduleDto.dayCategory,
        );

      if (existingSchedule && existingSchedule.id !== id) {
        throw new BadRequestException(
          '¡Ya existe un horario con esa hora de inicio y categoría de día! 😱',
        );
      }

      const updatedSchedule = await this.scheduleRepository.update(
        schedule,
        updateScheduleDto,
      );

      return new StandardResponse<Schedule>(
        true,
        'Horario actualizado con éxito.',
        updatedSchedule,
        200,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      throw new InternalServerErrorException(
        'Error interno al actualizar el horario.',
      );
    }
  }
}
