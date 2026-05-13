import { HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { USER_REPOSITORY, UserRepositoryPort } from '../../domain/ports/user.repository.port';

const TEMPORARY_PASSWORD = 'Curve1234#';

@Injectable()
export class ResetUserPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(id: string): Promise<StandardResponse<{ temporaryPassword: string }>> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    await this.cognito.adminSetTemporaryPassword(user.email, TEMPORARY_PASSWORD);

    return new StandardResponse(
      true,
      'Contraseña temporal restablecida. El usuario deberá cambiarla al iniciar sesión.',
      { temporaryPassword: TEMPORARY_PASSWORD },
      HttpStatus.OK,
    );
  }
}
