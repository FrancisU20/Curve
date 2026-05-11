import { BadRequestException, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { Between, FindOptionsWhere } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';

@Injectable()
export class FindAllUsersPlansUseCase {
  constructor(
    @Inject(USERS_PLAN_REPOSITORY)
    private readonly usersPlanRepository: UsersPlanRepositoryPort,
  ) {}

  async execute(
    status?: 'A' | 'I' | 'C' | 'E',
    startDate?: string,
    endDate?: string,
    userId?: string,
  ): Promise<StandardResponse<UsersPlan[]>> {
    try {
      const queryFilters: FindOptionsWhere<UsersPlan> = {};

      if (status && !['A', 'I', 'C', 'E'].includes(status)) {
        throw new BadRequestException('¡El estado proporcionado no es válido! 😅');
      }

      if (status) {
        queryFilters.status = status;
      }

      if (userId) {
        const userExists = await this.usersPlanRepository.findUserById(userId);

        if (!userExists) {
          throw new NotFoundException('¡El usuario no dispone de planes! 😅');
        }

        queryFilters.user = { id: userId };
      }

      if (startDate && isNaN(new Date(startDate).getTime())) {
        throw new BadRequestException('¡La fecha de inicio proporcionada no es válida! 😅');
      }

      if (endDate && isNaN(new Date(endDate).getTime())) {
        throw new BadRequestException('¡La fecha de fin proporcionada no es válida! 😅');
      }

      if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
        throw new BadRequestException('¡La fecha de inicio no puede ser mayor que la fecha de fin! 😅');
      }

      if (startDate || endDate) {
        const start = startDate
          ? new Date(startDate + 'T00:00:00.000Z')
          : new Date(0);
        const end = endDate ? new Date(endDate + 'T23:59:59.999Z') : new Date();
        queryFilters.planStart = Between(
          start.toISOString().slice(0, 10),
          end.toISOString().slice(0, 10),
        ) as any;
      }

      const usersPlans = await this.usersPlanRepository.findAll(queryFilters);

      if (!usersPlans.length && !userId) {
        const statusString =
          status == 'A'
            ? 'activos'
            : status == 'I'
              ? 'inactivos'
              : status == 'C'
                ? 'completos'
                : status == 'E'
                  ? 'expirados'
                  : '';
        throw new NotFoundException('¡No se encontraron planes ' + statusString + '!');
      }

      if (!usersPlans.length && userId) {
        throw new NotFoundException('¡No se encontraron planes ! 😅');
      }

      return new StandardResponse<UsersPlan[]>(
        true,
        '¡Lista de planes de usuarios obtenida con éxito! 🎉',
        usersPlans,
        200,
      );
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) throw error;
      AppLogger.error('Error al obtener los UsersPlans', error);
      throw new InternalServerErrorException('¡Hubo un error al obtener los planes de usuarios! 😓');
    }
  }
}
