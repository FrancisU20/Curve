import { BadRequestException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { hashPassword } from 'src/common/helpers/password-helper/password-helper';
import { CognitoService } from 'src/cognito/cognito.service';
import { USER_REPOSITORY, UserRepositoryPort } from '../../domain/ports/user.repository.port';

@Injectable()
export class ConfirmForgotPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  /** Step 1: trigger OTP email */
  async sendOtp(email: string): Promise<StandardResponse<null>> {
    try {
      // Verify user exists in DB before triggering Cognito
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        // Return success anyway to avoid user enumeration
        return new StandardResponse(true, 'Si el correo existe, recibirás un código.', null, HttpStatus.OK);
      }
      await this.cognito.forgotPassword(email);
      return new StandardResponse(true, 'Código enviado. Revisa tu correo.', null, HttpStatus.OK);
    } catch (error) {
      throw new BadRequestException(error.message ?? 'Error al enviar el código.');
    }
  }

  /** Step 2: validate OTP + set new password */
  async confirm(email: string, code: string, newPassword: string): Promise<StandardResponse<null>> {
    try {
      await this.cognito.confirmForgotPassword(email, code, newPassword);

      // Sync new password hash to DB
      const user = await this.userRepository.findByEmail(email);
      if (user) {
        user.password = await hashPassword(newPassword);
        await this.userRepository.save(user);
      }

      return new StandardResponse(true, '¡Contraseña restablecida con éxito!', null, HttpStatus.OK);
    } catch (error) {
      const cognitoErrors: Record<string, string> = {
        CodeMismatchException: 'Código incorrecto. Verifica e intenta de nuevo.',
        ExpiredCodeException:  'El código ha expirado. Solicita uno nuevo.',
        InvalidPasswordException: 'La contraseña no cumple los requisitos mínimos.',
      };
      const msg = cognitoErrors[error.name] ?? error.message ?? 'Error al restablecer la contraseña.';
      throw new BadRequestException(msg);
    }
  }
}
