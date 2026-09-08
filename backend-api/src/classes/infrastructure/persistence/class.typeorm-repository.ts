import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Schedule } from 'src/schedules/entities/schedule.entity';
import { Class } from '../../entities/class.entity';
import { ClassRepositoryPort } from '../../domain/ports/class.repository.port';

@Injectable()
export class ClassTypeOrmRepository implements ClassRepositoryPort {
  constructor(
    @InjectRepository(Class)
    private readonly classRepository: Repository<Class>,
  ) {}

  create(cls: Partial<Class>): Class {
    return this.classRepository.create(cls);
  }

  save(classEntity: Partial<Class>): Promise<Class> {
    return this.classRepository.save(classEntity);
  }

  findByDateAndSchedule(
    classDate: string,
    scheduleId: string,
  ): Promise<Class | null> {
    return this.classRepository.findOne({
      where: {
        classDate,
        schedule: { id: scheduleId },
      },
    });
  }

  findById(id: string): Promise<Class | null> {
    return this.classRepository.findOne({ where: { id } });
  }

  findByIdWithSchedule(id: string): Promise<Class | null> {
    return this.classRepository.findOne({
      where: { id },
      relations: ['schedule'],
    });
  }

  findUpcoming(
    fromDate: string,
    toDate: string,
    tenantId?: string,
  ): Promise<Class[]> {
    return this.classRepository.find({
      relations: ['schedule', 'schedule.branch', 'schedule.exerciseType'],
      where: {
        classDate: Between(fromDate, toDate),
        ...(tenantId
          ? { schedule: { branch: { tenant: { id: tenantId } } } }
          : {}),
      },
      order: { classDate: 'ASC', schedule: { startHour: 'ASC' } },
    });
  }

  findScheduleById(id: string): Promise<Schedule | null> {
    return this.classRepository.manager.findOne(Schedule, {
      where: { id },
    });
  }

  update(classFound: Class, changes: Partial<Class>): Promise<Class> {
    return this.classRepository.save({ ...classFound, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    await this.classRepository.softDelete({ id });
  }
}
