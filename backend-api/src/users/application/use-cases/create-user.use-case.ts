import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpStatus } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { toLocalPhone } from 'src/common/helpers/phone.helper';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { handleUniqueConstraintError } from 'src/common/helpers/error-handler/error-handler';
import { CognitoService } from 'src/cognito/cognito.service';
import { CreateUserDto } from '../../dto/create-user.dto';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { ClientRoleService } from '../client-role.service';
import { isOtpEnabled } from '../otp-challenge.util';
import { registerClientIdentity } from '../register-client-identity';
import { RegistrationSummary } from '../registration-summary';
import { toRegistrationSummary } from '../to-registration-summary';
import { toUserProfile } from '../user-profile.mapper';
import { RenewPendingUserUseCase } from './renew-pending-user.use-case';

// PostgreSQL unique/FK constraint codes
const DB_CONSTRAINT_CODES = new Set(['23505', '23503']);

@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly clientRole: ClientRoleService,
    private readonly renewPendingUser: RenewPendingUserUseCase,
  ) {}

  async execute(
    createUserDto: CreateUserDto,
    tenantId?: string,
  ): Promise<StandardResponse<RegistrationSummary>> {
    createUserDto.phone = toLocalPhone(createUserDto.phone);
    createUserDto.email = createUserDto.email.trim().toLowerCase();

    const existingUser = await this.userRepository.findByEmail(
      createUserDto.email,
    );
    if (existingUser) {
      return this.renewPendingUser.execute(
        existingUser,
        createUserDto,
        tenantId,
      );
    }

    const savedUser = await this.saveUser(createUserDto);
    await this.registerIdentity(savedUser, createUserDto.password);
    await this.clientRole.assign(savedUser.id, tenantId);

    return new StandardResponse(
      true,
      isOtpEnabled()
        ? '¡Cuenta creada! Revisa tu correo para confirmar.'
        : '¡Cuenta creada! Ya puedes iniciar sesión.',
      toRegistrationSummary(savedUser),
      HttpStatus.CREATED,
    );
  }

  private async saveUser(createUserDto: CreateUserDto): Promise<User> {
    try {
      const newUser = this.userRepository.create(toUserProfile(createUserDto));
      return await this.userRepository.save(newUser);
    } catch (error) {
      if (DB_CONSTRAINT_CODES.has(error.code)) {
        throw new ConflictException(handleUniqueConstraintError(error));
      }
      if (error instanceof HttpException) throw error;
      AppLogger.error('Unexpected error creating user', error);
      throw new InternalServerErrorException(
        'Error inesperado al crear el usuario.',
      );
    }
  }

  private async registerIdentity(user: User, password: string): Promise<void> {
    try {
      await registerClientIdentity(this.cognito, user, password);
    } catch (cognitoError) {
      AppLogger.error(
        'Cognito signUp error, rolling back DB user',
        cognitoError,
      );
      await this.userRepository.deleteById(user.id).catch((rollbackError) =>
        AppLogger.error('Rollback failed for user', rollbackError, {
          userId: user.id,
        }),
      );
      throw new ServiceUnavailableException(
        isOtpEnabled()
          ? 'No se pudo enviar el correo de verificación. Por favor, intenta de nuevo.'
          : 'No se pudo activar la cuenta en el sistema de autenticación. Por favor, intenta de nuevo.',
      );
    }
  }
}
