import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';

@Injectable()
export class CompleteNewPasswordUseCase {
  constructor(
    private readonly cognito: CognitoService,
  ) {}

  async execute(email: string, newPassword: string, session: string): Promise<StandardResponse<null>> {
    try {
      await this.cognito.completeNewPassword(email, newPassword, session);

      return new StandardResponse<null>(
        true,
        '¡Contraseña actualizada! Ahora puedes iniciar sesión.',
        null,
        HttpStatus.OK,
      );
    } catch (error: any) {
      if (error?.status) throw error;
      const cognitoErrors: Record<string, string> = {
        InvalidPasswordException:  'La contraseña no cumple los requisitos mínimos: debe tener al menos 8 caracteres, una letra mayúscula, una minúscula, un número y un símbolo especial.',
        NotAuthorizedException:    'La sesión ha expirado. Por favor, vuelve a iniciar sesión e intenta de nuevo.',
        UserNotFoundException:     'Usuario no encontrado.',
        InvalidParameterException: 'Datos inválidos. Verifica la información e intenta de nuevo.',
        LimitExceededException:    'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
        TooManyRequestsException:  'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
      };
      const msg = cognitoErrors[error.name] ?? 'Error al cambiar la contraseña.';
      throw new BadRequestException(msg);
    }
  }
}
