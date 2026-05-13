import { HttpStatus, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { SmsService } from 'src/sms/sms.service';
import { User } from '../../entities/user.entity';
import { USER_REPOSITORY, UserRepositoryPort } from '../../domain/ports/user.repository.port';

@Injectable()
export class LoginUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly sms: SmsService,
  ) {}

  async execute(email: string, password: string, deviceId: string): Promise<StandardResponse<any>> {
    try {
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        throw new UnauthorizedException('¡Oops! 🤷‍♀️ No encontramos tu registro en Curve Pilates.');
      }

      const result = await this.cognito.signIn(email, password);

      if (!result.authenticated && result.challengeName === 'NEW_PASSWORD_REQUIRED') {
        let smsSent = false;
        if (this.sms.isMicrosoftEmail(email) && user.phone) {
          try {
            await this.sms.sendSms(
              user.phone,
              `Hola ${user.name}, ingresa a la app Curve Pilates y crea tu nueva contraseña para activar tu cuenta.`,
            );
            smsSent = true;
          } catch {
            // SMS failure is non-critical — challenge still returned
          }
        }
        return new StandardResponse(
          true,
          'Se requiere cambio de contraseña.',
          { challengeName: 'NEW_PASSWORD_REQUIRED', session: result.session, email, smsSent },
          HttpStatus.OK,
        );
      }

      delete user.password;
      return new StandardResponse<User>(true, '¡Inicio de sesión exitoso! 🎉', user, HttpStatus.OK);
    } catch (error) {
      const cognitoErrors: Record<string, string> = {
        NotAuthorizedException:    '¡Contraseña incorrecta! 🔑 Verifica e intenta de nuevo.',
        UserNotFoundException:     '¡No encontramos tu cuenta en Curve Pilates! 🤷‍♀️',
        UserNotConfirmedException: 'Debes confirmar tu correo electrónico antes de iniciar sesión.',
      };
      const msg = cognitoErrors[error.name] ?? error.message ?? 'Error inesperado al iniciar sesión.';
      throw new UnauthorizedException(msg);
    }
  }
}
