import { Schedule } from '../../entities/schedule.entity';

export const SCHEDULE_REPOSITORY = Symbol('SCHEDULE_REPOSITORY');

export interface ScheduleRepositoryPort {
  save(schedule: Partial<Schedule>): Promise<Schedule>;
  findAll(): Promise<Schedule[]>;
  findById(id: string): Promise<Schedule | null>;
  findByStartHourAndDayCategory(
    startHour: string,
    dayCategory: 'H' | 'W' | 'S',
  ): Promise<Schedule | null>;
  update(schedule: Schedule, changes: Partial<Schedule>): Promise<Schedule>;
  deleteById(id: string): Promise<void>;
}
