import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ecuadorDate, shiftDate } from 'src/common/time/booking-time';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserClassStatus } from 'src/common/constants/status.enum';
import { UserClass } from '../../entities/users-class.entity';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassFilters,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class FindAllUsersClassesUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(
    userId?: string,
    status?: UserClassStatus,
    startAt?: string,
    classId?: string,
  ): Promise<StandardResponse<UserClass[]>> {
    try {
      const filters: UsersClassFilters = {};

      if (userId) filters.userId = userId;
      if (status) filters.status = status;

      if (classId) {
        filters.classId = classId;
      } else if (!startAt) {
        filters.classDateFrom = shiftDate(ecuadorDate(), -30);
      } else {
        filters.classDateFrom = shiftDate(startAt.slice(0, 10), -1);
      }

      const usersClasses = await this.usersClassRepository.findAll(filters);

      return new StandardResponse(
        true,
        '¡Clases encontradas! 🎉',
        usersClasses,
        200,
      );
    } catch (error) {
      AppLogger.error('Error al buscar las clases', error);
      throw new InternalServerErrorException('¡Error al buscar las clases! 😓');
    }
  }
}
