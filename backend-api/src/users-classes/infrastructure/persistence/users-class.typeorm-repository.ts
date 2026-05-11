import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, In, Repository } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { CreateUsersClassDto } from '../../dto/create-users-class.dto';
import { UpdateUsersClassDto } from '../../dto/update-users-class.dto';
import { UserClass } from '../../entities/users-class.entity';
import { UsersClassRepositoryPort } from '../../domain/ports/users-class.repository.port';

@Injectable()
export class UsersClassTypeOrmRepository implements UsersClassRepositoryPort {
  constructor(
    @InjectRepository(UserClass)
    private readonly usersClassesRepository: Repository<UserClass>,
    private readonly dataSource: DataSource,
  ) {}

  async createReservation(
    createUsersClassDto: CreateUsersClassDto,
  ): Promise<UserClass | null> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const usersPlansRepo = queryRunner.manager.getRepository(UsersPlan);
      const classRepo = queryRunner.manager.getRepository(Class);
      const usersClassesRepo = queryRunner.manager.getRepository(UserClass);

      const userPlan = await usersPlansRepo.findOne({
        where: {
          user: { id: createUsersClassDto.userId },
          status: 'A',
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!userPlan) {
        throw new Error('¡No tienes un plan activo! 😓');
      }

      const userPlanWithPlan = await usersPlansRepo.findOne({
        where: { id: userPlan.id },
        relations: ['plan'],
      });

      if (!userPlanWithPlan?.plan) {
        throw new Error('¡Tu plan no tiene un detalle de clases asociado! 😓');
      }

      if (userPlan.scheduledClasses >= userPlanWithPlan.plan.classesCount) {
        throw new Error('¡Ya has alcanzado el límite de clases de tu plan! 😥');
      }

      const classToCheck = await classRepo.findOne({
        where: { id: createUsersClassDto.classId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!classToCheck || classToCheck.availableClasses <= 0) {
        throw new Error('¡No hay cupos disponibles para esta clase! 😓');
      }

      const reservedClass = await usersClassesRepo.findOne({
        where: {
          user: { id: createUsersClassDto.userId },
          class: { id: createUsersClassDto.classId },
          status: 'A',
        },
      });

      if (reservedClass) {
        throw new Error('¡Ya tienes una reserva para esta clase! 😅');
      }

      const newClass = usersClassesRepo.create({
        user: { id: createUsersClassDto.userId } as User,
        class: { id: createUsersClassDto.classId } as Class,
        status: createUsersClassDto.status || 'A',
      });

      const savedUserClass = await usersClassesRepo.save(newClass);

      await classRepo.update(classToCheck.id, {
        availableClasses: classToCheck.availableClasses - 1,
      });

      await usersPlansRepo.update(userPlan.id, {
        scheduledClasses: userPlan.scheduledClasses + 1,
      });

      const updatedScheduledCount = userPlan.scheduledClasses + 1;
      const totalClasses = userPlanWithPlan.plan.classesCount;

      if (updatedScheduledCount >= totalClasses) {
        await usersPlansRepo.update(userPlan.id, {
          status: 'C',
        });
      }

      await queryRunner.commitTransaction();

      return this.findByIdWithRelations(savedUserClass.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  findAll(where: FindOptionsWhere<UserClass>): Promise<UserClass[]> {
    return this.usersClassesRepository.find({
      where,
      relations: ['user', 'class', 'class.schedule'],
      order: { class: { classDate: 'ASC', schedule: { startHour: 'ASC' } } },
    });
  }

  findByIdWithRelations(id: string): Promise<UserClass | null> {
    return this.usersClassesRepository.findOne({
      where: { id },
      relations: ['user', 'class', 'class.schedule'],
    });
  }

  async updateReservation(
    id: string,
    updateUsersClassDto: UpdateUsersClassDto,
  ): Promise<UserClass | null> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const usersPlansRepo = queryRunner.manager.getRepository(UsersPlan);
      const classRepo = queryRunner.manager.getRepository(Class);
      const usersClassesRepo = queryRunner.manager.getRepository(UserClass);

      const userClass = await usersClassesRepo
        .createQueryBuilder('uc')
        .innerJoinAndSelect('uc.user', 'user')
        .innerJoinAndSelect('uc.class', 'class')
        .innerJoinAndSelect('class.schedule', 'schedule')
        .where('uc.id = :id', { id })
        .setLock('pessimistic_write')
        .getOne();

      if (!userClass) {
        throw new Error('¡Clase no encontrada!');
      }

      if (updateUsersClassDto.status === 'X') {
        // Accept A (active) or C (completed) — a completed plan can still
        // have a class cancelled if the user filled all slots then cancels one
        const userPlan = await usersPlansRepo.findOne({
          where: {
            user: { id: userClass.user.id },
            status: In(['A', 'C']),
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!userPlan) {
          throw new Error(
            '¡No se encontró un plan asociado para cancelar la cita! 😓',
          );
        }

        // Always return the slot to the class
        await classRepo.update(userClass.class.id, {
          availableClasses: userClass.class.availableClasses + 1,
        });

        // Decrement scheduled classes and restore plan status if it was completed
        if (userPlan.scheduledClasses > 0) {
          const newCount = userPlan.scheduledClasses - 1;
          await usersPlansRepo.update(userPlan.id, {
            scheduledClasses: newCount,
            // If plan was marked completed, returning a class makes it active again
            ...(userPlan.status === 'C' ? { status: 'A' } : {}),
          });
        }
      }

      await usersClassesRepo.update(id, updateUsersClassDto);
      await queryRunner.commitTransaction();

      return this.findByIdWithRelations(id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  findById(id: string): Promise<UserClass | null> {
    return this.usersClassesRepository.findOne({ where: { id } });
  }

  async deleteById(id: string): Promise<void> {
    await this.usersClassesRepository.delete(id);
  }
}
