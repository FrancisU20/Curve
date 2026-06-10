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
export class RemoveUsersClassUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(id: string) {
    try {
      const userClass = await this.usersClassRepository.findById(id);

      if (!userClass) {
        throw new NotFoundException('¡Clase reservada no encontrada! 😓');
      }

      await this.usersClassRepository.deleteById(id);

      return new StandardResponse(
        true,
        '¡Clase reservada eliminada con éxito! 🎉',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al eliminar la clase reservada', error);
      throw new InternalServerErrorException(
        '¡Error al eliminar la clase reservada! 😓',
      );
    }
  }
}
