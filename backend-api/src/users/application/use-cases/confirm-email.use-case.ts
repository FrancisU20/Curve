import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';

@Injectable()
export class ConfirmEmailUseCase {
  constructor(private readonly cognito: CognitoService) {}

  async execute(email: string, code: string): Promise<StandardResponse<null>> {
    try {
      await this.cognito.confirmSignUp(email, code);
      return new StandardResponse(true, '¡Correo confirmado! Ya puedes iniciar sesión.', null, HttpStatus.OK);
    } catch (error) {
      const cognitorErrors: Record<string, string> = {
        CodeMismatchException:   'Código incorrecto. Verifica e intenta de nuevo.',
        ExpiredCodeException:    'El código ha expirado. Solicita uno nuevo.',
        AliasExistsException:    'Este correo ya está confirmado.',
        NotAuthorizedException:  'Este correo ya fue confirmado.',
      };
      const msg = cognitorErrors[error.name] ?? error.message ?? 'Error al confirmar el correo.';
      throw new BadRequestException(msg);
    }
  }

  async resend(email: string): Promise<StandardResponse<null>> {
    try {
      await this.cognito.resendConfirmationCode(email);
      return new StandardResponse(true, 'Código reenviado. Revisa tu correo.', null, HttpStatus.OK);
    } catch (error) {
      throw new BadRequestException(error.message ?? 'Error al reenviar el código.');
    }
  }
}
