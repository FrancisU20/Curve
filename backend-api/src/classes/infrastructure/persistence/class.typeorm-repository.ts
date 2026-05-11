import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Schedule } from 'src/schedules/entities/schedule.entity';
import { CreateClassDto } from '../../dto/create-class.dto';
import { UpdateClassDto } from '../../dto/update-class.dto';
import { Class } from '../../entities/class.entity';
import { ClassRepositoryPort } from '../../domain/ports/class.repository.port';

@Injectable()
export class ClassTypeOrmRepository implements ClassRepositoryPort {
  constructor(
    @InjectRepository(Class)
    private readonly classRepository: Repository<Class>,
  ) {}

  create(createClassDto: CreateClassDto): Class {
    return this.classRepository.create({
      ...createClassDto,
      schedule: { id: createClassDto.schedule },
    });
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

  findUpcoming(fromDate: string, toDate: string): Promise<Class[]> {
    return this.classRepository.find({
      relations: ['schedule'],
      where: {
        classDate: Between(fromDate, toDate),
      },
      order: { classDate: 'ASC', schedule: { startHour: 'ASC' } },
    });
  }

  findScheduleById(id: string): Promise<Schedule | null> {
    return this.classRepository.manager.findOne(Schedule, {
      where: { id },
    });
  }

  update(classFound: Class, updateClassDto: UpdateClassDto): Promise<Class> {
    return this.classRepository.save({
      ...classFound,
      ...(updateClassDto.schedule && {
        schedule: { id: updateClassDto.schedule },
      }),
      ...(updateClassDto.classDate && { classDate: updateClassDto.classDate }),
      ...(updateClassDto.availableClasses && {
        availableClasses: updateClassDto.availableClasses,
      }),
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.classRepository.delete({ id });
  }
}
