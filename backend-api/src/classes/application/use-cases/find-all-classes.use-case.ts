import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ecuadorDate, shiftDate } from 'src/common/time/booking-time';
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
      const today = shiftDate(ecuadorDate(), -1);
      const thirtyDaysFromNow = shiftDate(today, 30);
      const classes = await this.classRepository.findUpcoming(
        today,
        thirtyDaysFromNow,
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
