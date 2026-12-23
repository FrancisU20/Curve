import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  UserPlanStatus,
  UserPlanOrigin,
} from 'src/common/constants/status.enum';
import { CreateUsersPlanDto } from '../../dto/create-users-plan.dto';
import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';
import { findAssignablePlan } from '../find-assignable-plan';

const PENDING_PLAN_MESSAGE =
  '¡El usuario tiene un plan en proceso de activación, no se puede crear otro! 😅';

@Injectable()
export class CreateUsersPlanUseCase {
  constructor(
    @Inject(USERS_PLAN_REPOSITORY)
    private readonly usersPlanRepository: UsersPlanRepositoryPort,
  ) {}

  async execute(
    createUsersPlanDto: CreateUsersPlanDto,
  ): Promise<StandardResponse<UsersPlan>> {
    try {
      const created = await this.assign(createUsersPlanDto);

      return new StandardResponse<UsersPlan>(
        true,
        '¡El plan del usuario ha sido creado con éxito! 🎉',
        await this.usersPlanRepository.findByIdWithRelations(created.id),
        201,
      );
    } catch (error) {
      return this.rejectCreation(error);
    }
  }

  private async assign(dto: CreateUsersPlanDto): Promise<UsersPlan> {
    const planStart = new Date();
    const plan = await findAssignablePlan(this.usersPlanRepository, dto.planId);
    const origin = dto.origin ?? UserPlanOrigin.PAID;
    this.assertOriginEvidence(origin, dto);
    await this.assertNoOpenPlan(dto.userId, plan.tenant.id);
    const user = await this.findExistingUser(dto.userId);
    const grantedBy = dto.grantedByUserId
      ? await this.usersPlanRepository.findUserById(dto.grantedByUserId)
      : null;

    return this.usersPlanRepository.create({
      user,
      plan,
      planStart,
      planEnd: this.planEndFrom(planStart, plan),
      paymentPhoto: dto.paymentPhoto ?? null,
      origin,
      grantedBy,
    });
  }

  private assertOriginEvidence(
    origin: UserPlanOrigin,
    { paymentPhoto, grantedByUserId }: CreateUsersPlanDto,
  ): void {
    if (origin === UserPlanOrigin.PAID && !paymentPhoto) {
      throw new BadRequestException(
        '¡Debes proporcionar una foto del comprobante de pago! 📸',
      );
    }
    if (origin === UserPlanOrigin.COMPLIMENTARY && !grantedByUserId) {
      throw new BadRequestException(
        '¡Un plan regalado debe registrar quién lo autorizó! 😅',
      );
    }
  }

  private async assertNoOpenPlan(
    userId: string,
    tenantId: string,
  ): Promise<void> {
    const activePlan = await this.usersPlanRepository.findByUserIdAndStatus(
      userId,
      UserPlanStatus.ACTIVE,
      tenantId,
    );
    if (activePlan) {
      throw new BadRequestException('¡El usuario ya tiene un plan activo! 😅');
    }

    const inactivePlan = await this.usersPlanRepository.findByUserIdAndStatus(
      userId,
      UserPlanStatus.INACTIVE,
      tenantId,
    );
    if (inactivePlan) throw new BadRequestException(PENDING_PLAN_MESSAGE);
  }

  private async findExistingUser(userId: string): Promise<User> {
    const user = await this.usersPlanRepository.findUserById(userId);
    if (!user) throw new BadRequestException('¡El usuario no existe! 😱');
    return user;
  }

  private planEndFrom(planStart: Date, plan: Plan): Date {
    const planEnd = new Date(planStart);
    planEnd.setDate(planEnd.getDate() + (plan.classesValidityPeriod || 0));
    return planEnd;
  }

  private rejectCreation(
    error: Error & { code?: string; constraint?: string },
  ): never {
    if (error instanceof BadRequestException) throw error;
    const violation = error?.code === '23505' ? error.constraint : undefined;

    if (violation === 'UQ_one_active_plan_per_user_tenant') {
      throw new BadRequestException(
        '¡La clienta ya tiene un plan activo! No puede adquirir otro hasta completarlo.',
      );
    }
    // Mismo chequeo que ya hacía este caso de uso más arriba
    // (findByUserIdAndStatus INACTIVE), ahora también respaldado por
    // UQ_one_pending_plan_per_user_tenant — dos altas concurrentes para
    // la misma clienta ya no pueden colarse ambas.
    if (violation === 'UQ_one_pending_plan_per_user_tenant') {
      throw new BadRequestException(PENDING_PLAN_MESSAGE);
    }

    AppLogger.error('Error al crear el UsersPlan', error);
    throw new InternalServerErrorException(
      '¡Hubo un error al crear el plan del usuario! 😓',
    );
  }
}
