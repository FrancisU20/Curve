import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { AppLogger } from 'src/common/logging/app-logger';
import {
  UserClassStatus,
  UserPlanStatus,
} from 'src/common/constants/status.enum';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateUsersClassDto } from '../../dto/update-users-class.dto';
import { UserClass } from '../../entities/users-class.entity';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';
import { PlanCredits } from '../plan-credits';

@Injectable()
export class UpdateUsersClassUseCase {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(
    id: string,
    dto: UpdateUsersClassDto,
  ): Promise<StandardResponse<UserClass>> {
    if (dto.status !== UserClassStatus.CANCELLED) {
      throw new BadRequestException(
        'Solo puedes cancelar la reserva. Para volver a la clase, reserva de nuevo.',
      );
    }

    await this.dataSource.transaction((manager) =>
      this.cancel(manager, id).catch((error) => this.rejectUpdate(error)),
    );

    return new StandardResponse(
      true,
      '¡Clase actualizada con éxito! 🎉',
      await this.usersClassRepository.findByIdWithRelations(id),
      200,
    );
  }

  private rejectUpdate(error: Error & { status?: number }): never {
    AppLogger.error('Error al actualizar la clase', error);
    if (error?.status) throw error;
    throw new BadRequestException(
      'No se pudo actualizar la clase. Intenta de nuevo.',
    );
  }

  private async cancel(manager: EntityManager, id: string): Promise<void> {
    const booking = await this.lockBooking(manager, id);

    if (booking.status !== UserClassStatus.SCHEDULED) {
      throw new BadRequestException(
        'Solo se pueden cancelar clases con estado activo.',
      );
    }

    // El cupo siempre se libera para que otra clienta pueda tomarlo
    await manager
      .getRepository(Class)
      .increment({ id: booking.class.id }, 'availableClasses', 1);

    // El crédito solo se puede devolver si sabemos qué plan financió
    // esta reserva. Reservas de antes de esta columna (backfill sin
    // coincidencia) no tienen users_plan_id y el crédito no se restaura
    // — es preferible a adivinar "el plan activo actual", que podría
    // ya ser un plan distinto.
    if (booking.usersPlan) {
      await this.restoreCredit(
        manager,
        booking.usersPlan.id,
        booking.class.schedule.exerciseType.id,
      );
    }

    await manager
      .getRepository(UserClass)
      .update(id, { status: UserClassStatus.CANCELLED });
  }

  // Postgres no permite FOR UPDATE sobre el lado nullable de un outer
  // join: usersPlan es leftJoinAndSelect (nullable: true — reservas de
  // antes de esa columna) y .setLock() sobre el queryBuilder bloquea
  // todas las tablas del join, no solo uc, así que esto reventaba con
  // "FOR UPDATE cannot be applied to the nullable side of an outer
  // join" en cualquier reserva CON usersPlan (la mayoría). Se bloquea
  // uc sola y las relaciones se leen aparte, sin lock.
  private async lockBooking(
    manager: EntityManager,
    id: string,
  ): Promise<UserClass> {
    const bookingRepo = manager.getRepository(UserClass);
    const lockedBooking = await bookingRepo.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    const booking =
      lockedBooking &&
      (await bookingRepo
        .createQueryBuilder('uc')
        .innerJoinAndSelect('uc.user', 'user')
        .innerJoinAndSelect('uc.class', 'class')
        .innerJoinAndSelect('class.schedule', 'schedule')
        .innerJoinAndSelect('schedule.exerciseType', 'exerciseType')
        .leftJoinAndSelect('uc.usersPlan', 'usersPlan')
        .where('uc.id = :id', { id })
        .getOne());

    if (!booking) {
      throw new NotFoundException('Reserva no encontrada.');
    }
    return booking;
  }

  private async restoreCredit(
    manager: EntityManager,
    planId: string,
    exerciseTypeId: string,
  ): Promise<void> {
    const plansRepo = manager.getRepository(UsersPlan);
    const plan = await plansRepo.findOne({
      where: { id: planId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!plan) return;

    const credits = await PlanCredits.load(manager, planId, exerciseTypeId);
    if (!credits.hasUsed) return;
    await credits.restore();

    // Si liberar este cupo hace que ya no estén TODOS los tipos
    // agotados, el plan deja de estar realmente completado.
    if (plan.status === UserPlanStatus.COMPLETED && !credits.allExhausted) {
      await plansRepo.update(planId, { status: UserPlanStatus.ACTIVE });
    }
  }
}
