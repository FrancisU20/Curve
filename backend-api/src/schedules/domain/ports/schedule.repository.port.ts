import { CreateScheduleDto } from '../../dto/create-schedule.dto';
import { UpdateScheduleDto } from '../../dto/update-schedule.dto';
import { Schedule } from '../../entities/schedule.entity';

export const SCHEDULE_REPOSITORY = Symbol('SCHEDULE_REPOSITORY');

export interface ScheduleRepositoryPort {
  save(schedule: Partial<Schedule>): Promise<Schedule>;
  findAll(): Promise<Schedule[]>;
  findById(id: string): Promise<Schedule | null>;
  findByStartHourAndDayCategory(
    startHour: string,
    dayCategory: CreateScheduleDto['dayCategory'],
  ): Promise<Schedule | null>;
  update(
    schedule: Schedule,
    updateScheduleDto: UpdateScheduleDto,
  ): Promise<Schedule>;
  deleteById(id: string): Promise<void>;
}
