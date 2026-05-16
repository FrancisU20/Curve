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
import { hashPassword } from 'src/common/helpers/password-helper/password-helper';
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

    try {
      await this.cognito.adminSetTemporaryPassword(user.email, TEMPORARY_PASSWORD);
    } catch (error: any) {
      const errorName = error?.name ?? error?.Code ?? error?.code;

      if (errorName === 'UserNotFoundException') {
        throw new NotFoundException(
          'El usuario existe en la base de datos, pero no existe en Cognito. Sincroniza la cuenta antes de resetear la contraseña.',
        );
      }

      if (errorName === 'InvalidPasswordException') {
        throw new BadRequestException('La contraseña temporal Curve1234# no cumple la política de seguridad de Cognito.');
      }

      if (errorName === 'InvalidParameterException') {
        throw new BadRequestException('No se pudo resetear la contraseña: parámetros inválidos. Verifica el estado del usuario en Cognito.');
      }

      if (errorName === 'TooManyRequestsException' || errorName === 'LimitExceededException') {
        throw new HttpException(
          'Cognito rechazó temporalmente la solicitud. Intenta nuevamente en unos minutos.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new BadGatewayException('No se pudo resetear la contraseña en Cognito. Intenta de nuevo o contacta soporte.');
    }

    user.password = await hashPassword(TEMPORARY_PASSWORD);
    await this.userRepository.save(user);

    return new StandardResponse(
      true,
      'Contraseña temporal restablecida. El usuario deberá cambiarla al iniciar sesión.',
      { temporaryPassword: TEMPORARY_PASSWORD },
      HttpStatus.OK,
    );
  }
}
