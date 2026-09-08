import { Schedule } from '../../entities/schedule.entity';

export const SCHEDULE_REPOSITORY = Symbol('SCHEDULE_REPOSITORY');

export interface ScheduleRepositoryPort {
  save(schedule: Partial<Schedule>): Promise<Schedule>;
  findAll(branchId?: string, exerciseTypeId?: string): Promise<Schedule[]>;
  findById(id: string): Promise<Schedule | null>;
  findDuplicate(
    startHour: string,
    dayCategory: 'H' | 'W' | 'S',
    branchId: string,
    exerciseTypeId: string,
  ): Promise<Schedule | null>;
  isExerciseTypeActiveForBranch(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<boolean>;
  update(schedule: Schedule, changes: Partial<Schedule>): Promise<Schedule>;
  deleteById(id: string): Promise<void>;
}
