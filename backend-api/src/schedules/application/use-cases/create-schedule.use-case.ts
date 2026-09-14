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
      const { branchId, exerciseTypeId, dayCategory, startHour, endHour } =
        createScheduleDto;

      // La FK compuesta en BD ya garantiza que (branchId, exerciseTypeId)
      // esté registrado; esta comprobación agrega que además esté
      // ACTUALMENTE activo, algo que la FK por sí sola no puede expresar.
      const isActive =
        await this.scheduleRepository.isExerciseTypeActiveForBranch(
          branchId,
          exerciseTypeId,
        );
      if (!isActive) {
        throw new BadRequestException(
          '¡Esta sucursal no tiene habilitado ese tipo de ejercicio! 😱',
        );
      }

      const existingSchedule = await this.scheduleRepository.findDuplicate(
        startHour,
        dayCategory,
        branchId,
        exerciseTypeId,
      );

      if (existingSchedule) {
        throw new BadRequestException(
          '¡Ya existe un horario con esa hora de inicio y categoría de día para esa sucursal y tipo! 😱',
        );
      }

      const savedSchedule = await this.scheduleRepository.save({
        branch: { id: branchId } as any,
        exerciseType: { id: exerciseTypeId } as any,
        dayCategory,
        startHour,
        endHour,
      });

      return new StandardResponse<Schedule[]>(
        true,
        '¡El horario ha sido creado con éxito! 🎉',
        [savedSchedule],
        201,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      // Respaldo de UQ_schedule_branch_type_day_hour (1789396000000) contra
      // el mismo chequeo sin lock de más arriba — dos altas concurrentes
      // para el mismo horario ya no pueden colar dos filas.
      if (error?.code === '23505') {
        throw new BadRequestException(
          '¡Ya existe un horario con esa hora de inicio y categoría de día para esa sucursal y tipo! 😱',
        );
      }
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al crear el horario! 😱',
      );
    }
  }
}
