import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateScheduleDto } from '../../dto/create-schedule.dto';
import { Schedule } from '../../entities/schedule.entity';
import {
  SCHEDULE_REPOSITORY,
  ScheduleRepositoryPort,
} from '../../domain/ports/schedule.repository.port';

@Injectable()
export class CreateScheduleUseCase {
  constructor(
    @Inject(SCHEDULE_REPOSITORY)
    private readonly scheduleRepository: ScheduleRepositoryPort,
  ) {}

  async execute(
    createScheduleDto: CreateScheduleDto,
  ): Promise<StandardResponse<Schedule[]>> {
    try {
      const newSchedule = createScheduleDto;
      const existingSchedule =
        await this.scheduleRepository.findByStartHourAndDayCategory(
          newSchedule.startHour,
          newSchedule.dayCategory,
        );

      if (existingSchedule) {
        throw new BadRequestException(
          '¡Ya existe un horario con esa hora de inicio y categoría de día! 😱',
        );
      }

      const savedSchedule = await this.scheduleRepository.save(newSchedule);

      return new StandardResponse<Schedule[]>(
        true,
        '¡El horario ha sido creado con éxito! 🎉',
        [savedSchedule],
        201,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al crear el horario! 😱',
      );
    }
  }
}
