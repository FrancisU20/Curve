import {
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class LoginUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(
    email: string,
    password: string,
  ): Promise<StandardResponse<any>> {
    try {
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        throw new UnauthorizedException(
          '¡Oops! 🤷‍♀️ No encontramos tu registro en Curve Pilates.',
        );
      }

      const result = await this.cognito.signIn(email, password);

      if (
        !result.authenticated &&
        result.challengeName === 'NEW_PASSWORD_REQUIRED'
      ) {
        return new StandardResponse(
          true,
          'Se requiere cambio de contraseña.',
          {
            challengeName: 'NEW_PASSWORD_REQUIRED',
            session: result.session,
            email,
          },
          HttpStatus.OK,
        );
      }

      return new StandardResponse(
        true,
        '¡Inicio de sesión exitoso! 🎉',
        {
          ...user,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
        HttpStatus.OK,
      );
    } catch (error) {
      const cognitoErrors: Record<string, string> = {
        NotAuthorizedException:
          '¡Contraseña incorrecta! 🔑 Verifica e intenta de nuevo.',
        UserNotFoundException: '¡No encontramos tu cuenta en Curve Pilates! 🤷‍♀️',
        UserNotConfirmedException:
          'Debes confirmar tu correo electrónico antes de iniciar sesión.',
      };
      const msg =
        cognitoErrors[error.name] ??
        'Error inesperado al iniciar sesión. Intenta de nuevo.';
      throw new UnauthorizedException(msg);
    }
  }
}
