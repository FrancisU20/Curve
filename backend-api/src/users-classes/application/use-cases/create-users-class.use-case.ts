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
import { bookingAllowed } from 'src/common/time/booking-time';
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

      // Postgres no permite FOR UPDATE sobre el lado nullable de un outer
      // join: relations: [...] siempre genera LEFT JOIN (independientemente
      // de nullable: false en la relación), así que combinarlo con
      // lock: pessimistic_write revienta con "FOR UPDATE cannot be applied
      // to the nullable side of an outer join". Se bloquea la fila de Class
      // sola (sin joins) y las relaciones se leen aparte, sin lock — son
      // datos inmutables (a qué horario/sucursal/tenant pertenece la clase),
      // no hace falta protegerlos con el mismo candado que availableClasses.
      const lockedClass = await classRepo.findOne({
        where: { id: dto.classId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedClass || lockedClass.availableClasses <= 0) {
        throw new BadRequestException(
          '¡No hay cupos disponibles para esta clase! 😓',
        );
      }

      const classToBook = await classRepo.findOne({
        where: { id: dto.classId },
        relations: [
          'schedule',
          'schedule.branch',
          'schedule.branch.tenant',
          'schedule.exerciseType',
        ],
      });

      if (
        !bookingAllowed(
          classToBook.classDate,
          classToBook.schedule.startHour,
          new Date(),
          classToBook.schedule.branch.tenant.timezone,
        )
      ) {
        throw new BadRequestException(
          'Debes reservar con más de 2 horas de anticipación.',
        );
      }

      const tenantId = classToBook.schedule.branch.tenant.id;
      const exerciseTypeId = classToBook.schedule.exerciseType.id;

      // El plan activo se busca en el tenant de la clase, no "cualquier
      // plan activo" del usuario — una persona puede tener un plan activo
      // en Curve y otro en un tenant distinto a la vez.
      const userPlan = await plansRepo.findOne({
        where: {
          user: { id: dto.userId },
          status: UserPlanStatus.ACTIVE,
          tenant: { id: tenantId },
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!userPlan) {
        throw new BadRequestException(
          '¡No tienes un plan activo en esta empresa! 😓',
        );
      }

      const consumptionRows = await consumptionRepo.find({
        where: { usersPlan: { id: userPlan.id } },
        relations: ['exerciseType'],
      });

      // Primero busca el cupo específico de este tipo; si el plan es
      // "maestro" (pool compartido) no tendrá fila por tipo, sino una única
      // fila comodín (exerciseType null) que cubre cualquier clase.
      const matchedRow =
        consumptionRows.find(
          (row) => row.exerciseType?.id === exerciseTypeId,
        ) ?? consumptionRows.find((row) => row.exerciseType === null);

      if (!matchedRow) {
        throw new BadRequestException(
          '¡Tu plan no cubre este tipo de clase! 😓',
        );
      }

      if (matchedRow.scheduledClasses >= matchedRow.allocatedClasses) {
        throw new BadRequestException(
          '¡Ya alcanzaste el límite de clases de este tipo en tu plan! 😥',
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
        usersPlan: { id: userPlan.id } as UsersPlan,
        status: UserClassStatus.SCHEDULED,
      });

      const saved = await bookingRepo.save(newBooking);

      await classRepo.update(lockedClass.id, {
        availableClasses: lockedClass.availableClasses - 1,
      });

      const newScheduledCount = matchedRow.scheduledClasses + 1;
      await consumptionRepo.update(matchedRow.id, {
        scheduledClasses: newScheduledCount,
      });

      // COMPLETED solo cuando TODOS los tipos del plan están agotados, no
      // solo el que se acaba de reservar.
      const allExhausted = consumptionRows.every((row) =>
        row.id === matchedRow.id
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
