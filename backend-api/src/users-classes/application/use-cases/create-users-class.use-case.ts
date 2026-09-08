import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { UsersPlanTypeConsumption } from 'src/users-plans/entities/users-plan-type-consumption.entity';
import { AppLogger } from 'src/common/logging/app-logger';
import {
  UserClassStatus,
  UserPlanStatus,
} from 'src/common/constants/status.enum';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateUsersClassDto } from '../../dto/create-users-class.dto';
import { UserClass } from '../../entities/users-class.entity';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class CreateUsersClassUseCase {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(
    dto: CreateUsersClassDto,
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

      const userPlan = await plansRepo.findOne({
        where: { user: { id: dto.userId }, status: UserPlanStatus.ACTIVE },
        lock: { mode: 'pessimistic_write' },
      });

      if (!userPlan) {
        throw new BadRequestException('¡No tienes un plan activo! 😓');
      }

      const consumptionRows = await consumptionRepo.find({
        where: { usersPlan: { id: userPlan.id } },
      });

      if (!consumptionRows.length) {
        throw new BadRequestException('¡Tu plan no tiene clases asociadas! 😓');
      }

      // TODO(Slice 6): shim temporal. El agendamiento todavía no sabe a qué
      // tipo de ejercicio pertenece la clase (Schedule/Class no tienen
      // exercise_type_id hasta esa slice), así que solo se soporta un plan
      // de un único tipo — con más de una fila de consumo no hay forma
      // segura de saber cuál descontar sin esa información.
      if (consumptionRows.length > 1) {
        throw new BadRequestException(
          'Los planes mix todavía no soportan agendamiento automático. 😓',
        );
      }
      const consumptionRow = consumptionRows[0];

      if (consumptionRow.scheduledClasses >= consumptionRow.allocatedClasses) {
        throw new BadRequestException(
          '¡Ya alcanzaste el límite de clases de tu plan! 😥',
        );
      }

      const classToBook = await classRepo.findOne({
        where: { id: dto.classId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!classToBook || classToBook.availableClasses <= 0) {
        throw new BadRequestException(
          '¡No hay cupos disponibles para esta clase! 😓',
        );
      }

      const existing = await bookingRepo.findOne({
        where: {
          user: { id: dto.userId },
          class: { id: dto.classId },
          status: UserClassStatus.SCHEDULED,
        },
      });

      if (existing) {
        throw new BadRequestException(
          '¡Ya tienes una reserva activa para esta clase! 😅',
        );
      }

      const newBooking = bookingRepo.create({
        user: { id: dto.userId } as User,
        class: { id: dto.classId } as Class,
        status: UserClassStatus.SCHEDULED,
      });

      const saved = await bookingRepo.save(newBooking);

      await classRepo.update(classToBook.id, {
        availableClasses: classToBook.availableClasses - 1,
      });

      const newScheduledCount = consumptionRow.scheduledClasses + 1;
      await consumptionRepo.update(consumptionRow.id, {
        scheduledClasses: newScheduledCount,
      });

      // COMPLETED solo cuando TODOS los tipos del plan están agotados. Con
      // un único tipo (bloqueado arriba) esto ya es la comprobación real,
      // no un shim: se generaliza sola en cuanto existan planes mix.
      const allExhausted = consumptionRows.every((row) =>
        row.id === consumptionRow.id
          ? newScheduledCount >= row.allocatedClasses
          : row.scheduledClasses >= row.allocatedClasses,
      );
      if (allExhausted) {
        await plansRepo.update(userPlan.id, {
          status: UserPlanStatus.COMPLETED,
        });
      }

      await queryRunner.commitTransaction();

      const result = await this.usersClassRepository.findByIdWithRelations(
        saved.id,
      );
      return new StandardResponse(
        true,
        '¡Clase reservada con éxito! 🎉',
        result,
        201,
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      if (error instanceof HttpException) throw error;
      AppLogger.error('Error al reservar la clase', error);
      throw new BadRequestException(
        'No se pudo reservar la clase. Intenta de nuevo.',
      );
    } finally {
      await queryRunner.release();
    }
  }
}
