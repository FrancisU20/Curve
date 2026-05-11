import { HttpStatus, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { User } from '../../entities/user.entity';
import {
  PaginatedUsers,
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class FindAllUsersUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(status?: string): Promise<StandardResponse<User[]>> {
    try {
      const users = await this.userRepository.findAll(status);
      users.forEach((user) => { delete user.password; });
      return new StandardResponse<User[]>(true, 'Lista de usuarios obtenida con éxito. 🎉', users, HttpStatus.OK);
    } catch {
      throw new InternalServerErrorException('¡Error listar los usuarios! 😓');
    }
  }

  async executePaginated(page: number, limit: number, search?: string, status?: string): Promise<StandardResponse<PaginatedUsers>> {
    try {
      const result = await this.userRepository.findPaginated(page, limit, search, status);
      result.users.forEach((user) => { delete user.password; });
      return new StandardResponse<PaginatedUsers>(true, 'Lista paginada obtenida con éxito.', result, HttpStatus.OK);
    } catch {
      throw new InternalServerErrorException('¡Error al listar los usuarios! 😓');
    }
  }
}
