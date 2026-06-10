import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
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
        const today = new Date();
        const past30Days = new Date(today.setDate(today.getDate() - 30));
        filters.classDateFrom = past30Days.toISOString().slice(0, 10);
      } else {
        const startBuffer = new Date(startAt);
        startBuffer.setDate(startBuffer.getDate() - 1);
        filters.classDateFrom = startBuffer.toISOString().slice(0, 10);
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
