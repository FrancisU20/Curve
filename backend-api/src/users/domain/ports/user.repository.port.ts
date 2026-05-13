import { CreateUserDto } from '../../dto/create-user.dto';
import { UpdateUserDto } from '../../dto/update-user.dto';
import { User } from '../../entities/user.entity';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface PaginatedUsers {
  users: User[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface UserRepositoryPort {
  create(createUserDto: CreateUserDto): User;
  save(user: User): Promise<User>;
  findAll(status?: string): Promise<User[]>;
  findPaginated(page: number, limit: number, search?: string, status?: string): Promise<PaginatedUsers>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByPhone(phone: string): Promise<User | null>;
  updateById(id: string, updateUserDto: UpdateUserDto): Promise<void>;
  deleteById(id: string): Promise<void>;
}
