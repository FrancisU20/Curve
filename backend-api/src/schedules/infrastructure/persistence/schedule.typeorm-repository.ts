import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Schedule } from '../../entities/schedule.entity';
import { ScheduleRepositoryPort } from '../../domain/ports/schedule.repository.port';

@Injectable()
export class ScheduleTypeOrmRepository implements ScheduleRepositoryPort {
  constructor(
    @InjectRepository(Schedule)
    private readonly scheduleRepository: Repository<Schedule>,
  ) {}

  save(schedule: Partial<Schedule>): Promise<Schedule> {
    return this.scheduleRepository.save(schedule);
  }

  findAll(): Promise<Schedule[]> {
    return this.scheduleRepository.find();
  }

  findById(id: string): Promise<Schedule | null> {
    return this.scheduleRepository.findOne({ where: { id } });
  }

  findByStartHourAndDayCategory(
    startHour: string,
    dayCategory: 'H' | 'W' | 'S',
  ): Promise<Schedule | null> {
    return this.scheduleRepository.findOne({
      where: {
        startHour,
        dayCategory,
      },
    });
  }

  update(schedule: Schedule, changes: Partial<Schedule>): Promise<Schedule> {
    return this.scheduleRepository.save({ ...schedule, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    await this.scheduleRepository.delete({ id });
  }
}
