import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class FindUsersClassUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(id: string) {
    try {
      const userClass =
        await this.usersClassRepository.findByIdWithRelations(id);
      if (!userClass) {
        throw new NotFoundException('¡Clase no encontrada! 😓');
      }
      return new StandardResponse(
        true,
        '¡Clase encontrada! 🎉',
        userClass,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al buscar la clase', error);
      throw new InternalServerErrorException('¡Error al buscar la clase! 😓');
    }
  }
}
