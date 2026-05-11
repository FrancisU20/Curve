import { BadRequestException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { hashPassword } from 'src/common/helpers/password-helper/password-helper';
import { CognitoService } from 'src/cognito/cognito.service';
import { User } from '../../entities/user.entity';
import { USER_REPOSITORY, UserRepositoryPort } from '../../domain/ports/user.repository.port';

@Injectable()
export class CompleteNewPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(email: string, newPassword: string, session: string): Promise<StandardResponse<User>> {
    try {
      await this.cognito.completeNewPassword(email, newPassword, session);

      // Also update the password hash in DB for consistency
      const user = await this.userRepository.findByEmail(email);
      if (user) {
        user.password = await hashPassword(newPassword);
        await this.userRepository.save(user);
        delete user.password;
      }

      return new StandardResponse<User>(
        true,
        '¡Contraseña actualizada! Ahora puedes iniciar sesión.',
        user,
        HttpStatus.OK,
      );
    } catch (error) {
      throw new BadRequestException(error.message ?? 'Error al cambiar la contraseña.');
    }
  }
}
