import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserPlanStatus } from 'src/common/constants/status.enum';
import { CreateUsersPlanDto } from '../../dto/create-users-plan.dto';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';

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
      const currentDate = new Date();
      const plan = await this.usersPlanRepository.findPlanById(
        createUsersPlanDto.planId,
      );
      if (!plan) {
        throw new BadRequestException('¡El plan seleccionado no existe! 😱');
      }

      const activePlan = await this.usersPlanRepository.findByUserIdAndStatus(
        createUsersPlanDto.userId,
        UserPlanStatus.ACTIVE,
      );
      if (activePlan) {
        throw new BadRequestException(
          '¡El usuario ya tiene un plan activo! 😅',
        );
      }

      const inactivePlan = await this.usersPlanRepository.findByUserIdAndStatus(
        createUsersPlanDto.userId,
        UserPlanStatus.INACTIVE,
      );
      if (inactivePlan) {
        throw new BadRequestException(
          '¡El usuario tiene un plan en proceso de activación, no se puede crear otro! 😅',
        );
      }

      const planEndDate = new Date(currentDate);
      planEndDate.setDate(
        planEndDate.getDate() + (plan.classesValidityPeriod || 0),
      );

      const user = await this.usersPlanRepository.findUserById(
        createUsersPlanDto.userId,
      );
      if (!user) {
        throw new BadRequestException('¡El usuario no existe! 😱');
      }

      if (!createUsersPlanDto.paymentPhoto) {
        throw new BadRequestException(
          '¡Debes proporcionar una foto del comprobante de pago! 📸',
        );
      }

      const newUsersPlan = this.usersPlanRepository.create(
        user,
        plan,
        currentDate,
        planEndDate,
        createUsersPlanDto.paymentPhoto ?? null,
      );
      const savedPlan = await this.usersPlanRepository.save(newUsersPlan);
      const fullUsersPlan =
        await this.usersPlanRepository.findByIdWithRelations(savedPlan.id);

      return new StandardResponse<UsersPlan>(
        true,
        '¡El plan del usuario ha sido creado con éxito! 🎉',
        fullUsersPlan,
        201,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      if (
        error?.code === '23505' &&
        error?.constraint === 'UQ_one_active_plan_per_user'
      ) {
        throw new BadRequestException(
          '¡La clienta ya tiene un plan activo! No puede adquirir otro hasta completarlo.',
        );
      }
      AppLogger.error('Error al crear el UsersPlan', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al crear el plan del usuario! 😓',
      );
    }
  }
}
