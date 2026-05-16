import { FindOptionsWhere } from 'typeorm';
import { UserClass } from '../../entities/users-class.entity';

export const USERS_CLASS_REPOSITORY = Symbol('USERS_CLASS_REPOSITORY');

export interface UsersClassRepositoryPort {
  findAll(where: FindOptionsWhere<UserClass>): Promise<UserClass[]>;
  findByIdWithRelations(id: string): Promise<UserClass | null>;
  findById(id: string): Promise<UserClass | null>;
  deleteById(id: string): Promise<void>;
}
