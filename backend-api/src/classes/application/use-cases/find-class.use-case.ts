import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Class } from '../../entities/class.entity';
import {
  CLASS_REPOSITORY,
  ClassRepositoryPort,
} from '../../domain/ports/class.repository.port';

@Injectable()
export class FindClassUseCase {
  constructor(
    @Inject(CLASS_REPOSITORY)
    private readonly classRepository: ClassRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<Class>> {
    try {
      const classFound = await this.classRepository.findByIdWithSchedule(id);

      if (!classFound) {
        throw new NotFoundException('¡Clase no encontrada! 😱');
      }

      return new StandardResponse<Class>(
        true,
        '¡Clase encontrada! 🎉',
        classFound,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al buscar la clase! 😱',
      );
    }
  }
}
