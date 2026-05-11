import { FindOptionsWhere } from 'typeorm';
import { CreateUsersClassDto } from '../../dto/create-users-class.dto';
import { UpdateUsersClassDto } from '../../dto/update-users-class.dto';
import { UserClass } from '../../entities/users-class.entity';

export const USERS_CLASS_REPOSITORY = Symbol('USERS_CLASS_REPOSITORY');

export interface UsersClassRepositoryPort {
  createReservation(
    createUsersClassDto: CreateUsersClassDto,
  ): Promise<UserClass | null>;
  findAll(where: FindOptionsWhere<UserClass>): Promise<UserClass[]>;
  findByIdWithRelations(id: string): Promise<UserClass | null>;
  updateReservation(
    id: string,
    updateUsersClassDto: UpdateUsersClassDto,
  ): Promise<UserClass | null>;
  findById(id: string): Promise<UserClass | null>;
  deleteById(id: string): Promise<void>;
}
