import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { UsersPlanTypeConsumption } from 'src/users-plans/entities/users-plan-type-consumption.entity';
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

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const plansRepo = queryRunner.manager.getRepository(UsersPlan);
      const consumptionRepo = queryRunner.manager.getRepository(
        UsersPlanTypeConsumption,
      );
      const classRepo = queryRunner.manager.getRepository(Class);
      const bookingRepo = queryRunner.manager.getRepository(UserClass);

      // Postgres no permite FOR UPDATE sobre el lado nullable de un outer
      // join: usersPlan es leftJoinAndSelect (nullable: true — reservas de
      // antes de esa columna) y .setLock() sobre el queryBuilder bloquea
      // todas las tablas del join, no solo uc, así que esto reventaba con
      // "FOR UPDATE cannot be applied to the nullable side of an outer
      // join" en cualquier reserva CON usersPlan (la mayoría). Se bloquea
      // uc sola y las relaciones se leen aparte, sin lock.
      const lockedBooking = await bookingRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Reserva no encontrada.');
      }

      const booking = await bookingRepo
        .createQueryBuilder('uc')
        .innerJoinAndSelect('uc.user', 'user')
        .innerJoinAndSelect('uc.class', 'class')
        .innerJoinAndSelect('class.schedule', 'schedule')
        .innerJoinAndSelect('schedule.exerciseType', 'exerciseType')
        .leftJoinAndSelect('uc.usersPlan', 'usersPlan')
        .where('uc.id = :id', { id })
        .getOne();

      if (!booking) {
        throw new NotFoundException('Reserva no encontrada.');
      }

      if (booking.status !== UserClassStatus.SCHEDULED) {
        throw new BadRequestException(
          'Solo se pueden cancelar clases con estado activo.',
        );
      }

      // El cupo siempre se libera para que otra clienta pueda tomarlo
      await classRepo.increment(
        { id: booking.class.id },
        'availableClasses',
        1,
      );

      // El crédito solo se puede devolver si sabemos qué plan financió
      // esta reserva. Reservas de antes de esta columna (backfill sin
      // coincidencia) no tienen users_plan_id y el crédito no se restaura
      // — es preferible a adivinar "el plan activo actual", que podría
      // ya ser un plan distinto.
      if (booking.usersPlan) {
        const plan = await plansRepo.findOne({
          where: { id: booking.usersPlan.id },
          lock: { mode: 'pessimistic_write' },
        });

        if (plan) {
          const consumptionRows = await consumptionRepo.find({
            where: { usersPlan: { id: plan.id } },
            relations: ['exerciseType'],
          });
          const matchedRow =
            consumptionRows.find(
              (row) =>
                row.exerciseType?.id === booking.class.schedule.exerciseType.id,
            ) ?? consumptionRows.find((row) => row.exerciseType === null);

          if (matchedRow && matchedRow.scheduledClasses > 0) {
            const newScheduledCount = matchedRow.scheduledClasses - 1;
            await consumptionRepo.update(matchedRow.id, {
              scheduledClasses: newScheduledCount,
            });

            // Si liberar este cupo hace que ya no estén TODOS los tipos
            // agotados, el plan deja de estar realmente completado.
            if (plan.status === UserPlanStatus.COMPLETED) {
              const stillAllExhausted = consumptionRows.every((row) =>
                row.id === matchedRow.id
                  ? newScheduledCount >= row.allocatedClasses
                  : row.scheduledClasses >= row.allocatedClasses,
              );
              if (!stillAllExhausted) {
                await plansRepo.update(plan.id, {
                  status: UserPlanStatus.ACTIVE,
                });
              }
            }
          }
        }
      }

      await bookingRepo.update(id, { status: UserClassStatus.CANCELLED });
      await queryRunner.commitTransaction();

      const result = await this.usersClassRepository.findByIdWithRelations(id);
      return new StandardResponse(
        true,
        '¡Clase actualizada con éxito! 🎉',
        result,
        200,
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      AppLogger.error('Error al actualizar la clase', error);
      if (error?.status) throw error;
      throw new BadRequestException(
        'No se pudo actualizar la clase. Intenta de nuevo.',
      );
    } finally {
      await queryRunner.release();
    }
  }
}
