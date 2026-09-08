import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserPlanStatus } from 'src/common/constants/status.enum';
import { UpdateUsersPlanDto } from '../../dto/update-users-plan.dto';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';
import { getPlanUpdateMessage } from './users-plan-messages';

@Injectable()
export class UpdateUsersPlanUseCase {
  constructor(
    @Inject(USERS_PLAN_REPOSITORY)
    private readonly usersPlanRepository: UsersPlanRepositoryPort,
  ) {}

  async execute(
    id: string,
    updateUsersPlanDto: UpdateUsersPlanDto,
  ): Promise<StandardResponse<UsersPlan>> {
    try {
      const userPlan = await this.usersPlanRepository.findByIdWithRelations(id);

      if (!userPlan) {
        throw new NotFoundException('¡El plan del usuario no existe! 😅');
      }

      if (updateUsersPlanDto.status === UserPlanStatus.ACTIVE) {
        const existingActive =
          await this.usersPlanRepository.findByUserIdAndStatus(
            userPlan.user.id,
            UserPlanStatus.ACTIVE,
            userPlan.tenant.id,
          );
        if (existingActive && existingActive.id !== id) {
          throw new BadRequestException(
            'Esta clienta ya tiene un plan activo. Debe completarse antes de activar uno nuevo.',
          );
        }
      }

      if (
        updateUsersPlanDto.planStart &&
        updateUsersPlanDto.planEnd &&
        new Date(updateUsersPlanDto.planStart) >
          new Date(updateUsersPlanDto.planEnd)
      ) {
        throw new BadRequestException(
          '¡La fecha de inicio no puede ser mayor que la fecha de fin! 😅',
        );
      }

      const changes: Partial<UsersPlan> = {};
      if (updateUsersPlanDto.status) changes.status = updateUsersPlanDto.status;
      if (updateUsersPlanDto.planId)
        changes.plan = { id: updateUsersPlanDto.planId } as any;
      if (updateUsersPlanDto.planStart)
        changes.planStart = updateUsersPlanDto.planStart;
      if (updateUsersPlanDto.planEnd)
        changes.planEnd = updateUsersPlanDto.planEnd;

      const updateUserPlan = await this.usersPlanRepository.update(
        userPlan,
        changes,
      );
      const updateMessage = getPlanUpdateMessage(updateUserPlan.status);

      return new StandardResponse<UsersPlan>(
        true,
        updateMessage,
        updateUserPlan,
        200,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      AppLogger.error('Error al actualizar el UsersPlan', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al actualizar el plan del usuario! 😓',
      );
    }
  }
}
