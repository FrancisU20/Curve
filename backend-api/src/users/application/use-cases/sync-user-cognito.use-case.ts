import {
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { generateTemporaryPassword } from 'src/common/helpers/password.helper';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class SyncUserCognitoUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(id: string): Promise<StandardResponse<{ synced: boolean }>> {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const cognitoStatus = await this.cognito.adminGetUserStatus(user.email);

    if (cognitoStatus !== null) {
      return new StandardResponse(
        true,
        `El usuario ya existe en Cognito (estado: ${cognitoStatus}).`,
        { synced: false },
        HttpStatus.OK,
      );
    }

    // User exists in DB but not in Cognito — create with temp password.
    // adminCreateUser leaves the account in FORCE_CHANGE_PASSWORD so the user
    // must set their own password on first login.
    const temporaryPassword = generateTemporaryPassword();
    try {
      await this.cognito.adminCreateUser(
        user.email,
        temporaryPassword,
        'client',
        user.dniNumber,
        user.phone,
      );
    } catch (e: any) {
      AppLogger.error('Cognito sync error for user', e, { email: user.email });
      throw new ServiceUnavailableException(
        'No se pudo sincronizar el usuario con Cognito. Verifica los permisos de la Lambda e intenta de nuevo.',
      );
    }

    return new StandardResponse(
      true,
      `Usuario sincronizado. Contraseña temporal: ${temporaryPassword}. Deberá cambiarla al iniciar sesión.`,
      { synced: true },
      HttpStatus.OK,
    );
  }
}
