import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { CognitoService } from 'src/cognito/cognito.service';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { User } from '../../entities/user.entity';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class RemoveUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(id: string): Promise<StandardResponse<User>> {
    try {
      const user = await this.userRepository.findById(id);

      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }

      // Borrado lógico, no físico: hoy este endpoint borraba en cascada el
      // histórico de planes y reservas de la persona (onDelete: CASCADE en
      // esas FK). Deshabilitar en vez de eliminar en Cognito conserva la
      // identidad para poder reactivarla sin recrear la cuenta.
      await this.userRepository.deleteById(id);

      try {
        await this.cognito.adminDisableUser(user.email);
      } catch (e) {
        AppLogger.error('Error al deshabilitar usuario en Cognito', e);
      }

      return new StandardResponse<User>(
        true,
        '¡Lamentamos verte partir! 😢 Tu cuenta ha sido desactivada exitosamente.',
        user,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        '¡Error al remover el usuario! 😓',
      );
    }
  }
}
