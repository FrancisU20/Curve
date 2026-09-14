import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserStatus } from 'src/common/constants/status.enum';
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

  async execute(
    status?: UserStatus,
    tenantId?: string,
  ): Promise<StandardResponse<User[]>> {
    try {
      const users = await this.userRepository.findAll(status, tenantId);
      return new StandardResponse<User[]>(
        true,
        'Lista de usuarios obtenida con éxito. 🎉',
        users,
        HttpStatus.OK,
      );
    } catch (error) {
      AppLogger.error('Error al listar los usuarios', error);
      throw new InternalServerErrorException('¡Error listar los usuarios! 😓');
    }
  }

  async executePaginated(
    page: number,
    limit: number,
    search?: string,
    status?: UserStatus,
    tenantId?: string,
  ): Promise<StandardResponse<PaginatedUsers>> {
    try {
      const result = await this.userRepository.findPaginated(
        page,
        limit,
        search,
        status,
        tenantId,
      );
      return new StandardResponse<PaginatedUsers>(
        true,
        'Lista paginada obtenida con éxito.',
        result,
        HttpStatus.OK,
      );
    } catch (error) {
      AppLogger.error('Error al listar los usuarios paginados', error);
      throw new InternalServerErrorException(
        '¡Error al listar los usuarios! 😓',
      );
    }
  }
}
