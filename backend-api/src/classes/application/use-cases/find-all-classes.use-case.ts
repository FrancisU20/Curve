import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { addDays } from 'date-fns';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Class } from '../../entities/class.entity';
import {
  CLASS_REPOSITORY,
  ClassRepositoryPort,
} from '../../domain/ports/class.repository.port';

@Injectable()
export class FindAllClassesUseCase {
  constructor(
    @Inject(CLASS_REPOSITORY)
    private readonly classRepository: ClassRepositoryPort,
  ) {}

  async execute(tenantId?: string): Promise<StandardResponse<Class[]>> {
    try {
      const today = new Date(new Date().setDate(new Date().getDate() - 1));
      const thirtyDaysFromNow = addDays(today, 30);
      const classes = await this.classRepository.findUpcoming(
        today.toISOString().split('T')[0],
        thirtyDaysFromNow.toISOString().split('T')[0],
        tenantId,
      );

      return new StandardResponse<Class[]>(
        true,
        '¡Clases encontradas! 🎉',
        classes,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al buscar las clases! 😱',
      );
    }
  }
}
