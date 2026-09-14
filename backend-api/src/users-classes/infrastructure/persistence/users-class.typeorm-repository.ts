import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, MoreThanOrEqual, Repository } from 'typeorm';
import { UserClass } from '../../entities/users-class.entity';
import {
  UsersClassFilters,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class UsersClassTypeOrmRepository implements UsersClassRepositoryPort {
  constructor(
    @InjectRepository(UserClass)
    private readonly usersClassesRepository: Repository<UserClass>,
  ) {}

  findAll(filters: UsersClassFilters): Promise<UserClass[]> {
    const where: FindOptionsWhere<UserClass> = {};

    if (filters.userId) where.user = { id: filters.userId };
    if (filters.status) where.status = filters.status as any;

    if (filters.classId) {
      where.class = { id: filters.classId };
    } else if (filters.classDateFrom) {
      where.class = {
        classDate: MoreThanOrEqual(filters.classDateFrom) as any,
      };
    }

    return this.usersClassesRepository.find({
      where,
      relations: [
        'user',
        'class',
        'class.schedule',
        'class.schedule.branch',
        'class.schedule.exerciseType',
        'attendance',
      ],
      order: { class: { classDate: 'ASC', schedule: { startHour: 'ASC' } } },
    });
  }

  findByIdWithRelations(id: string): Promise<UserClass | null> {
    return this.usersClassesRepository.findOne({
      where: { id },
      relations: [
        'user',
        'class',
        'class.schedule',
        'class.schedule.branch',
        'class.schedule.exerciseType',
        'usersPlan',
        'attendance',
      ],
    });
  }

  findById(id: string): Promise<UserClass | null> {
    return this.usersClassesRepository.findOne({ where: { id } });
  }

  async deleteById(id: string): Promise<void> {
    await this.usersClassesRepository.softDelete(id);
  }
}
