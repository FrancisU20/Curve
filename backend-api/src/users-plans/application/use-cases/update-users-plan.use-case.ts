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
import { Plan } from 'src/plans/entities/plan.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';
import { findAssignablePlan } from '../find-assignable-plan';
import { getPlanUpdateMessage } from './users-plan-messages';

const ACTIVE_PLAN_MESSAGE =
  'Esta clienta ya tiene un plan activo. Debe completarse antes de activar uno nuevo.';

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
      const usersPlan = await this.applyChanges(id, updateUsersPlanDto);

      return new StandardResponse<UsersPlan>(
        true,
        getPlanUpdateMessage(usersPlan.status),
        usersPlan,
        200,
      );
    } catch (error) {
      return this.rejectUpdate(error);
    }
  }

  private async applyChanges(
    id: string,
    dto: UpdateUsersPlanDto,
  ): Promise<UsersPlan> {
    const usersPlan = await this.usersPlanRepository.findByIdWithRelations(id);
    if (!usersPlan) {
      throw new NotFoundException('¡El plan del usuario no existe! 😅');
    }

    if (dto.status === UserPlanStatus.ACTIVE) {
      await this.assertNoOtherActivePlan(usersPlan);
    }
    this.assertDateOrder(dto);
    const newPlan = await this.findNewPlan(usersPlan, dto.planId);
    const updated = await this.usersPlanRepository.update(
      usersPlan,
      this.toChanges(dto),
      newPlan,
    );
    if (!newPlan) return updated;

    return (
      (await this.usersPlanRepository.findByIdWithRelations(id)) ?? updated
    );
  }

  private async assertNoOtherActivePlan({
    id,
    user,
    tenant,
  }: UsersPlan): Promise<void> {
    const existingActive = await this.usersPlanRepository.findByUserIdAndStatus(
      user.id,
      UserPlanStatus.ACTIVE,
      tenant.id,
    );
    if (existingActive && existingActive.id !== id) {
      throw new BadRequestException(ACTIVE_PLAN_MESSAGE);
    }
  }

  private assertDateOrder({ planStart, planEnd }: UpdateUsersPlanDto): void {
    if (planStart && planEnd && new Date(planStart) > new Date(planEnd)) {
      throw new BadRequestException(
        '¡La fecha de inicio no puede ser mayor que la fecha de fin! 😅',
      );
    }
  }

  // Cambiar de plan reemplaza los cupos por tipo: los que tenía (del plan
  // anterior) ya no corresponden a nada — se regeneran desde cero según
  // el nuevo plan, sin arrastrar consumo previo. Es un plan distinto, no
  // una edición del mismo.
  private async findNewPlan(
    usersPlan: UsersPlan,
    planId?: string,
  ): Promise<Plan | undefined> {
    if (!planId || planId === usersPlan.plan.id) return undefined;
    return findAssignablePlan(this.usersPlanRepository, planId);
  }

  private toChanges({
    status,
    planStart,
    planEnd,
  }: UpdateUsersPlanDto): Partial<UsersPlan> {
    return {
      ...(status && { status }),
      ...(planStart && { planStart }),
      ...(planEnd && { planEnd }),
    };
  }

  private rejectUpdate(
    error: Error & { code?: string; constraint?: string },
  ): never {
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
      throw new BadRequestException(ACTIVE_PLAN_MESSAGE);
    }

    AppLogger.error('Error al actualizar el UsersPlan', error);
    throw new InternalServerErrorException(
      '¡Hubo un error al actualizar el plan del usuario! 😓',
    );
  }
}
