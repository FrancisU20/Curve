import { Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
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

      await this.userRepository.deleteById(id);

      // Best-effort: remove from Cognito; if not found there, ignore silently
      try {
        await this.cognito.adminDeleteUser(user.email);
      } catch (_) {}

      return new StandardResponse<User>(
        true,
        '¡Lamentamos verte partir! 😢 Tu cuenta ha sido eliminada exitosamente.',
        user,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('¡Error al remover el usuario! 😓');
    }
  }
}
