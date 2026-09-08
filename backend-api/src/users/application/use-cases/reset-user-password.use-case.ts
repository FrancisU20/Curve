import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { generateTemporaryPassword } from 'src/common/helpers/password.helper';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class ResetUserPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(
    id: string,
  ): Promise<StandardResponse<{ temporaryPassword: string }>> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    const temporaryPassword = generateTemporaryPassword();

    try {
      await this.cognito.adminSetTemporaryPassword(
        user.email,
        temporaryPassword,
      );
    } catch (error: any) {
      const errorName = error?.name ?? error?.Code ?? error?.code;

      if (errorName === 'UserNotFoundException') {
        throw new NotFoundException(
          'El usuario existe en la base de datos, pero no existe en Cognito. Sincroniza la cuenta antes de resetear la contraseña.',
        );
      }

      if (errorName === 'InvalidPasswordException') {
        throw new BadRequestException(
          'La contraseña temporal generada no cumple la política de seguridad de Cognito. Intenta de nuevo.',
        );
      }

      if (errorName === 'InvalidParameterException') {
        throw new BadRequestException(
          'No se pudo resetear la contraseña: parámetros inválidos. Verifica el estado del usuario en Cognito.',
        );
      }

      if (
        errorName === 'TooManyRequestsException' ||
        errorName === 'LimitExceededException'
      ) {
        throw new HttpException(
          'Cognito rechazó temporalmente la solicitud. Intenta nuevamente en unos minutos.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new BadGatewayException(
        'No se pudo resetear la contraseña en Cognito. Intenta de nuevo o contacta soporte.',
      );
    }

    return new StandardResponse(
      true,
      'Contraseña temporal restablecida. El usuario deberá cambiarla al iniciar sesión.',
      { temporaryPassword },
      HttpStatus.OK,
    );
  }
}
