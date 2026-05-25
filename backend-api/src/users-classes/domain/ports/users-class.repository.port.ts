import { UserClass } from '../../entities/users-class.entity';
import { UserClassStatus } from 'src/common/constants/status.enum';

export interface UsersClassFilters {
  userId?: string;
  status?: UserClassStatus;
  classId?: string;
  classDateFrom?: string;
}

export const USERS_CLASS_REPOSITORY = Symbol('USERS_CLASS_REPOSITORY');

export interface UsersClassRepositoryPort {
  findAll(filters: UsersClassFilters): Promise<UserClass[]>;
  findByIdWithRelations(id: string): Promise<UserClass | null>;
  findById(id: string): Promise<UserClass | null>;
  deleteById(id: string): Promise<void>;
}
