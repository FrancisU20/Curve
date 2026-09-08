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
      const classRepo = queryRunner.manager.getRepository(Class);
      const bookingRepo = queryRunner.manager.getRepository(UserClass);

      const userPlan = await plansRepo.findOne({
        where: { user: { id: dto.userId }, status: UserPlanStatus.ACTIVE },
        lock: { mode: 'pessimistic_write' },
      });

      if (!userPlan) {
        throw new BadRequestException('¡No tienes un plan activo! 😓');
      }

      const userPlanWithDetails = await plansRepo.findOne({
        where: { id: userPlan.id },
        relations: ['plan', 'plan.allocations'],
      });

      if (!userPlanWithDetails?.plan) {
        throw new BadRequestException('¡Tu plan no tiene clases asociadas! 😓');
      }

      // TODO(Slice 6): esto es un shim temporal — suma los cupos de todos los
      // tipos del plan como si fueran una sola bolsa. Da el mismo resultado
      // que antes solo porque hoy Curve tiene un único tipo por plan; en
      // cuanto existan planes mix hay que descontar del tipo específico de
      // la clase reservada, no de un total agregado.
      const totalClassesCount = userPlanWithDetails.plan.allocations.reduce(
        (sum, allocation) => sum + allocation.classesCount,
        0,
      );

      if (userPlan.scheduledClasses >= totalClassesCount) {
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

      const newScheduledCount = userPlan.scheduledClasses + 1;
      await plansRepo.update(userPlan.id, {
        scheduledClasses: newScheduledCount,
        ...(newScheduledCount >= totalClassesCount
          ? { status: UserPlanStatus.COMPLETED }
          : {}),
      });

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
