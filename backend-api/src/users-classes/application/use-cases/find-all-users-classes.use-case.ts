import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { FindOptionsWhere, MoreThanOrEqual } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserClass } from '../../entities/users-class.entity';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class FindAllUsersClassesUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(
    userId?:  string,
    status?:  'A' | 'I' | 'C' | 'E',
    startAt?: string,
    classId?: string,
  ): Promise<StandardResponse<UserClass[]>> {
    try {
      const where: FindOptionsWhere<UserClass> = {};

      if (userId) {
        where.user = { id: userId };
      }

      if (status) {
        where.status = status as any;
      }

      if (classId) {
        // Filter by specific class — skip date range filter
        where.class = { id: classId };
      } else if (!startAt) {
        const today = new Date();
        const past30Days = new Date(today.setDate(today.getDate() - 30));
        where.class = {
          classDate: MoreThanOrEqual(
            past30Days.toISOString().slice(0, 10),
          ) as any,
        };
      } else {
        const startBuffer = new Date(startAt);
        startBuffer.setDate(startBuffer.getDate() - 1);
        where.class = {
          classDate: MoreThanOrEqual(
            startBuffer.toISOString().slice(0, 10),
          ) as any,
        };
      }

      const usersClasses = await this.usersClassRepository.findAll(where);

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
