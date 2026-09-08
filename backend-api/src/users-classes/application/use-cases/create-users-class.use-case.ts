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

      const classToBook = await classRepo.findOne({
        where: { id: dto.classId },
        relations: [
          'schedule',
          'schedule.branch',
          'schedule.branch.tenant',
          'schedule.exerciseType',
        ],
        lock: { mode: 'pessimistic_write' },
      });

      if (!classToBook || classToBook.availableClasses <= 0) {
        throw new BadRequestException(
          '¡No hay cupos disponibles para esta clase! 😓',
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

      const matchedRow = consumptionRows.find(
        (row) => row.exerciseType.id === exerciseTypeId,
      );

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

      await classRepo.update(classToBook.id, {
        availableClasses: classToBook.availableClasses - 1,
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
