import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { AppLogger } from 'src/common/logging/app-logger';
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

  async execute(dto: CreateUsersClassDto): Promise<StandardResponse<UserClass>> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const plansRepo   = queryRunner.manager.getRepository(UsersPlan);
      const classRepo   = queryRunner.manager.getRepository(Class);
      const bookingRepo = queryRunner.manager.getRepository(UserClass);

      const userPlan = await plansRepo.findOne({
        where: { user: { id: dto.userId }, status: 'A' },
        lock: { mode: 'pessimistic_write' },
      });

      if (!userPlan) {
        throw new BadRequestException('¡No tienes un plan activo! 😓');
      }

      const userPlanWithDetails = await plansRepo.findOne({
        where: { id: userPlan.id },
        relations: ['plan'],
      });

      if (!userPlanWithDetails?.plan) {
        throw new BadRequestException('¡Tu plan no tiene clases asociadas! 😓');
      }

      if (userPlan.scheduledClasses >= userPlanWithDetails.plan.classesCount) {
        throw new BadRequestException('¡Ya alcanzaste el límite de clases de tu plan! 😥');
      }

      const classToBook = await classRepo.findOne({
        where: { id: dto.classId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!classToBook || classToBook.availableClasses <= 0) {
        throw new BadRequestException('¡No hay cupos disponibles para esta clase! 😓');
      }

      const existing = await bookingRepo.findOne({
        where: { user: { id: dto.userId }, class: { id: dto.classId }, status: 'A' },
      });

      if (existing) {
        throw new BadRequestException('¡Ya tienes una reserva activa para esta clase! 😅');
      }

      const newBooking = bookingRepo.create({
        user:  { id: dto.userId }  as User,
        class: { id: dto.classId } as Class,
        status: 'A',
      });

      const saved = await bookingRepo.save(newBooking);

      await classRepo.update(classToBook.id, {
        availableClasses: classToBook.availableClasses - 1,
      });

      const newScheduledCount = userPlan.scheduledClasses + 1;
      await plansRepo.update(userPlan.id, {
        scheduledClasses: newScheduledCount,
        ...(newScheduledCount >= userPlanWithDetails.plan.classesCount ? { status: 'C' } : {}),
      });

      await queryRunner.commitTransaction();

      const result = await this.usersClassRepository.findByIdWithRelations(saved.id);
      return new StandardResponse(true, '¡Clase reservada con éxito! 🎉', result, 201);

    } catch (error) {
      await queryRunner.rollbackTransaction();
      AppLogger.error('Error al reservar la clase', error);
      if (error?.status) throw error;
      throw new BadRequestException('No se pudo reservar la clase. Intenta de nuevo.');
    } finally {
      await queryRunner.release();
    }
  }
}
