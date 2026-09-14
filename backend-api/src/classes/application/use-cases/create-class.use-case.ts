import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { handleUniqueConstraintError } from 'src/common/helpers/error-handler/error-handler';
import { CreateClassDto } from '../../dto/create-class.dto';
import { Class } from '../../entities/class.entity';
import {
  CLASS_REPOSITORY,
  ClassRepositoryPort,
} from '../../domain/ports/class.repository.port';

@Injectable()
export class CreateClassUseCase {
  constructor(
    @Inject(CLASS_REPOSITORY)
    private readonly classRepository: ClassRepositoryPort,
  ) {}

  async execute(
    createClassDto: CreateClassDto,
  ): Promise<StandardResponse<Class[]>> {
    try {
      const existingClass = await this.classRepository.findByDateAndSchedule(
        createClassDto.classDate,
        createClassDto.schedule,
      );

      if (existingClass) {
        throw new BadRequestException(
          '¡Ya existe una clase en esa fecha y horario! 😱',
        );
      }

      const newClass = this.classRepository.create({
        classDate: createClassDto.classDate,
        availableClasses: createClassDto.availableClasses,
        schedule: { id: createClassDto.schedule } as any,
      });
      const savedClass = await this.classRepository.save(newClass);
      const classWithRelations =
        await this.classRepository.findByIdWithSchedule(savedClass.id);

      return new StandardResponse<Class[]>(
        true,
        '¡La clase ha sido creada con éxito! 🎉',
        classWithRelations,
        201,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      // Respaldo de UQ_class_schedule_date (1789396000000) contra el mismo
      // chequeo sin lock de más arriba — dos altas concurrentes para la
      // misma fecha+horario ya no pueden colar dos clases.
      if (error?.code === '23505') {
        throw new BadRequestException(
          '¡Ya existe una clase en esa fecha y horario! 😱',
        );
      }
      const errorMessage = handleUniqueConstraintError(error);
      throw new InternalServerErrorException(errorMessage);
    }
  }
}
