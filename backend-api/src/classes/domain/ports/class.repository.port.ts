import { Schedule } from 'src/schedules/entities/schedule.entity';
import { Class } from '../../entities/class.entity';

export const CLASS_REPOSITORY = Symbol('CLASS_REPOSITORY');

export interface ClassRepositoryPort {
  create(cls: Partial<Class>): Class;
  save(classEntity: Partial<Class>): Promise<Class>;
  findByDateAndSchedule(
    classDate: string,
    scheduleId: string,
  ): Promise<Class | null>;
  findById(id: string): Promise<Class | null>;
  findByIdWithSchedule(id: string): Promise<Class | null>;
  findUpcoming(
    fromDate: string,
    toDate: string,
    tenantId?: string,
  ): Promise<Class[]>;
  findScheduleById(id: string): Promise<Schedule | null>;
  update(classFound: Class, changes: Partial<Class>): Promise<Class>;
  deleteById(id: string): Promise<void>;
}
