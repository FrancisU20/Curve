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

      const booking = await bookingRepo
        .createQueryBuilder('uc')
        .innerJoinAndSelect('uc.user', 'user')
        .innerJoinAndSelect('uc.class', 'class')
        .innerJoinAndSelect('class.schedule', 'schedule')
        .where('uc.id = :id', { id })
        .setLock('pessimistic_write')
        .getOne();

      if (!booking) {
        throw new NotFoundException('Reserva no encontrada.');
      }

      if (dto.status === UserClassStatus.CANCELLED) {
        if (booking.status !== UserClassStatus.SCHEDULED) {
          throw new BadRequestException(
            'Solo se pueden cancelar clases con estado activo.',
          );
        }

        // El cupo siempre se libera para que otra clienta pueda tomarlo
        await classRepo.update(booking.class.id, {
          availableClasses: booking.class.availableClasses + 1,
        });

        // Solo se restaura el crédito si la clienta tiene un plan activo.
        // TODO(Slice 6): esto sigue infiriendo "el plan activo actual del
        // usuario" en vez de usar UserClass.users_plan_id (no existe hasta
        // esa slice) — igual que antes, si el plan ya quedó 'C' (completado)
        // el crédito no se restaura ni se reabre el plan; Slice 6 corrige
        // ambas cosas a la vez que agrega esa FK.
        const activePlan = await plansRepo.findOne({
          where: {
            user: { id: booking.user.id },
            status: UserPlanStatus.ACTIVE,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (activePlan) {
          const consumptionRows = await consumptionRepo.find({
            where: { usersPlan: { id: activePlan.id } },
          });
          // Mismo shim de un-único-tipo que en la reserva: sin
          // exercise_type_id en Class todavía no hay forma de saber a cuál
          // fila devolver el crédito si hubiera más de una.
          const consumptionRow = consumptionRows[0];
          if (consumptionRow && consumptionRow.scheduledClasses > 0) {
            await consumptionRepo.update(consumptionRow.id, {
              scheduledClasses: consumptionRow.scheduledClasses - 1,
            });
          }
        }
      }

      await bookingRepo.update(id, dto);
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
