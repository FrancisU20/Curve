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

      // Cambiar de plan reemplaza los cupos por tipo: los que tenía (del plan
      // anterior) ya no corresponden a nada — se regeneran desde cero según
      // el nuevo plan, sin arrastrar consumo previo. Es un plan distinto, no
      // una edición del mismo.
      const planChanged =
        !!updateUsersPlanDto.planId &&
        updateUsersPlanDto.planId !== userPlan.plan.id;
      let newPlan: Awaited<
        ReturnType<UsersPlanRepositoryPort['findPlanById']>
      > = null;
      if (planChanged) {
        newPlan = await this.usersPlanRepository.findPlanById(
          updateUsersPlanDto.planId,
        );
        if (!newPlan) {
          throw new BadRequestException('¡El plan seleccionado no existe! 😱');
        }
        if (!newPlan.allocations?.length) {
          throw new BadRequestException(
            '¡El plan seleccionado no tiene tipos de ejercicio configurados! 😱',
          );
        }
      }

      const changes: Partial<UsersPlan> = {};
      if (updateUsersPlanDto.status) changes.status = updateUsersPlanDto.status;
      if (planChanged) changes.plan = { id: updateUsersPlanDto.planId } as any;
      if (updateUsersPlanDto.planStart)
        changes.planStart = updateUsersPlanDto.planStart;
      if (updateUsersPlanDto.planEnd)
        changes.planEnd = updateUsersPlanDto.planEnd;

      const updateUserPlan = await this.usersPlanRepository.update(
        userPlan,
        changes,
      );

      let finalUserPlan = updateUserPlan;
      if (planChanged && newPlan) {
        await this.usersPlanRepository.deleteConsumptionRows(userPlan.id);
        await this.usersPlanRepository.createConsumptionRows(
          userPlan.id,
          newPlan.allocations.map((allocation) => ({
            exerciseTypeId: allocation.exerciseType?.id ?? null,
            classesCount: allocation.classesCount,
          })),
        );
        finalUserPlan =
          (await this.usersPlanRepository.findByIdWithRelations(userPlan.id)) ??
          updateUserPlan;
      }

      const updateMessage = getPlanUpdateMessage(finalUserPlan.status);

      return new StandardResponse<UsersPlan>(
        true,
        updateMessage,
        finalUserPlan,
        200,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      // La lectura findByUserIdAndStatus(ACTIVE) de más arriba no está
      // dentro de una transacción con lock — dos activaciones concurrentes
      // para la misma clienta pueden pasarla ambas. UQ_one_active_plan_per_user_tenant
      // (1788404000000) es el respaldo real; sin este catch, la que pierde
      // la carrera caía en un 500 genérico en vez de un mensaje claro.
      if (
        error?.code === '23505' &&
        error?.constraint === 'UQ_one_active_plan_per_user_tenant'
      ) {
        throw new BadRequestException(
          'Esta clienta ya tiene un plan activo. Debe completarse antes de activar uno nuevo.',
        );
      }
      AppLogger.error('Error al actualizar el UsersPlan', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al actualizar el plan del usuario! 😓',
      );
    }
  }
}
