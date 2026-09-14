import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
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
export class CompleteNewPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async execute(
    email: string,
    newPassword: string,
    session: string,
    tenantId?: string,
  ): Promise<StandardResponse<any>> {
    try {
      const { accessToken, refreshToken } =
        await this.cognito.completeNewPassword(email, newPassword, session);

      const user = await this.userRepository.findByEmail(email);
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
        '¡Contraseña actualizada! Iniciando sesión...',
        {
          ...user,
          roles: resolved?.roles ?? [],
          role,
          accessToken,
          refreshToken,
        },
        HttpStatus.OK,
      );
    } catch (error: any) {
      if (error?.status) throw error;
      const cognitoErrors: Record<string, string> = {
        InvalidPasswordException:
          'La contraseña no cumple los requisitos mínimos: debe tener al menos 8 caracteres, una letra mayúscula, una minúscula, un número y un símbolo especial.',
        NotAuthorizedException:
          'La sesión ha expirado. Por favor, vuelve a iniciar sesión e intenta de nuevo.',
        UserNotFoundException: 'Usuario no encontrado.',
        InvalidParameterException:
          'Datos inválidos. Verifica la información e intenta de nuevo.',
        LimitExceededException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
        TooManyRequestsException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
      };
      const msg =
        cognitoErrors[error.name] ?? 'Error al cambiar la contraseña.';
      throw new BadRequestException(msg);
    }
  }
}
