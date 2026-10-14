import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { resolveLegacyRole } from 'src/auth/legacy-role-compat.util';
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
    private readonly tenantContext: TenantContextService,
  ) {}

  async execute(
    email: string,
    password: string,
    tenantId?: string,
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

      // El rol dejó de vivir en users (Slice 3): se resuelve por tenant.
      // Login no exige tenant (autenticación es independiente de
      // autorización) — sin header válido, roles queda vacío y el
      // frontend decide qué hacer con una sesión sin acceso a esa empresa.
      const resolved = tenantId
        ? await this.tenantContext.resolve(email, tenantId)
        : null;
      // COMPAT TEMPORAL — ver legacy-role-compat.util.ts para cuándo borrar.
      const role = await resolveLegacyRole(
        this.tenantContext,
        email,
        resolved?.roles,
      );

      return new StandardResponse(
        true,
        '¡Inicio de sesión exitoso! 🎉',
        {
          ...user,
          roles: resolved?.roles ?? [],
          role,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
        HttpStatus.OK,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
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
