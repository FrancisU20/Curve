import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserPlanStatus } from 'src/common/constants/status.enum';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanFilters,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';

@Injectable()
export class FindAllUsersPlansUseCase {
  constructor(
    @Inject(USERS_PLAN_REPOSITORY)
    private readonly usersPlanRepository: UsersPlanRepositoryPort,
  ) {}

  async execute(
    status?: UserPlanStatus,
    startDate?: string,
    endDate?: string,
    userId?: string,
    tenantId?: string,
  ): Promise<StandardResponse<UsersPlan[]>> {
    try {
      const filters: UsersPlanFilters = {};

      if (status && !Object.values(UserPlanStatus).includes(status)) {
        throw new BadRequestException(
          '¡El estado proporcionado no es válido! 😅',
        );
      }

      if (status) filters.status = status;

      if (userId) {
        filters.userId = userId;
      }

      if (tenantId) {
        filters.tenantId = tenantId;
      }

      if (startDate && isNaN(new Date(startDate).getTime())) {
        throw new BadRequestException(
          '¡La fecha de inicio proporcionada no es válida! 😅',
        );
      }

      if (endDate && isNaN(new Date(endDate).getTime())) {
        throw new BadRequestException(
          '¡La fecha de fin proporcionada no es válida! 😅',
        );
      }

      if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
        throw new BadRequestException(
          '¡La fecha de inicio no puede ser mayor que la fecha de fin! 😅',
        );
      }

      if (startDate || endDate) {
        const start = startDate
          ? new Date(startDate + 'T00:00:00.000Z')
          : new Date(0);
        const end = endDate ? new Date(endDate + 'T23:59:59.999Z') : new Date();
        filters.planStartFrom = start.toISOString().slice(0, 10);
        filters.planStartTo = end.toISOString().slice(0, 10);
      }

      const usersPlans = await this.usersPlanRepository.findAll(filters);

      return new StandardResponse<UsersPlan[]>(
        true,
        '¡Lista de planes de usuarios obtenida con éxito! 🎉',
        usersPlans,
        200,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      AppLogger.error('Error al obtener los UsersPlans', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al obtener los planes de usuarios! 😓',
      );
    }
  }
}
