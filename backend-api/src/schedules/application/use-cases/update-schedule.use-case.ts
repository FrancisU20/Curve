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

      const branchId = updateScheduleDto.branchId ?? schedule.branch.id;
      const exerciseTypeId =
        updateScheduleDto.exerciseTypeId ?? schedule.exerciseType.id;
      const dayCategory = updateScheduleDto.dayCategory ?? schedule.dayCategory;
      const startHour = updateScheduleDto.startHour ?? schedule.startHour;

      if (updateScheduleDto.branchId || updateScheduleDto.exerciseTypeId) {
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
      }

      const existingSchedule = await this.scheduleRepository.findDuplicate(
        startHour,
        dayCategory,
        branchId,
        exerciseTypeId,
      );

      if (existingSchedule && existingSchedule.id !== id) {
        throw new BadRequestException(
          '¡Ya existe un horario con esa hora de inicio y categoría de día para esa sucursal y tipo! 😱',
        );
      }

      const changes: Partial<Schedule> = {};
      if (updateScheduleDto.dayCategory)
        changes.dayCategory = updateScheduleDto.dayCategory;
      if (updateScheduleDto.startHour)
        changes.startHour = updateScheduleDto.startHour;
      if (updateScheduleDto.endHour)
        changes.endHour = updateScheduleDto.endHour;
      if (updateScheduleDto.branchId)
        changes.branch = { id: updateScheduleDto.branchId } as any;
      if (updateScheduleDto.exerciseTypeId)
        changes.exerciseType = { id: updateScheduleDto.exerciseTypeId } as any;

      const updatedSchedule = await this.scheduleRepository.update(
        schedule,
        changes,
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
      // Respaldo de UQ_schedule_branch_type_day_hour (1789396000000), ver
      // create-schedule.use-case.ts.
      if (error?.code === '23505') {
        throw new BadRequestException(
          '¡Ya existe un horario con esa hora de inicio y categoría de día para esa sucursal y tipo! 😱',
        );
      }
      throw new InternalServerErrorException(
        'Error interno al actualizar el horario.',
      );
    }
  }
}
