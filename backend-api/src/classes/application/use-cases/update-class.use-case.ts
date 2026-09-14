import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateClassDto } from '../../dto/update-class.dto';
import { Class } from '../../entities/class.entity';
import {
  CLASS_REPOSITORY,
  ClassRepositoryPort,
} from '../../domain/ports/class.repository.port';

@Injectable()
export class UpdateClassUseCase {
  constructor(
    @Inject(CLASS_REPOSITORY)
    private readonly classRepository: ClassRepositoryPort,
  ) {}

  async execute(
    id: string,
    updateClassDto: UpdateClassDto,
  ): Promise<StandardResponse<Class>> {
    try {
      const classFound = await this.classRepository.findById(id);

      if (!classFound) {
        throw new NotFoundException('¡Clase no encontrada! 😱');
      }

      if (updateClassDto.schedule) {
        const schedule = await this.classRepository.findScheduleById(
          updateClassDto.schedule,
        );

        if (!schedule) {
          throw new BadRequestException(
            '¡El horario proporcionado no existe! 😢',
          );
        }

        updateClassDto.schedule = schedule.id;
      }

      const existingClass = await this.classRepository.findByDateAndSchedule(
        updateClassDto.classDate || classFound.classDate,
        updateClassDto.schedule || classFound.schedule.id,
      );

      if (existingClass) {
        throw new BadRequestException(
          '¡Ya existe una clase en esa fecha y horario! 😱',
        );
      }

      const changes: Partial<Class> = {};
      if (updateClassDto.classDate)
        changes.classDate = updateClassDto.classDate;
      if (updateClassDto.availableClasses !== undefined)
        changes.availableClasses = updateClassDto.availableClasses;
      if (updateClassDto.schedule)
        changes.schedule = { id: updateClassDto.schedule } as any;

      const updatedClass = await this.classRepository.update(
        classFound,
        changes,
      );

      return new StandardResponse<Class>(
        true,
        '¡Clase actualizada con éxito! 🎉',
        updatedClass,
        200,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      // Respaldo de UQ_class_schedule_date (1789396000000), ver create-class.use-case.ts.
      if (error?.code === '23505') {
        throw new BadRequestException(
          '¡Ya existe una clase en esa fecha y horario! 😱',
        );
      }
      AppLogger.error('Error al actualizar la clase', error);
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al actualizar la clase! 😱',
      );
    }
  }
}
