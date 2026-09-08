import { User } from '../../entities/user.entity';
import { UserStatus } from 'src/common/constants/status.enum';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface PaginatedUsers {
  users: User[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface UserRepositoryPort {
  create(user: Partial<User>): User;
  save(user: User): Promise<User>;
  findAll(status?: UserStatus, tenantId?: string): Promise<User[]>;
  findPaginated(
    page: number,
    limit: number,
    search?: string,
    status?: UserStatus,
    tenantId?: string,
  ): Promise<PaginatedUsers>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByPhone(phone: string): Promise<User | null>;
  updateById(id: string, changes: Partial<User>): Promise<void>;
  deleteById(id: string): Promise<void>;
}
