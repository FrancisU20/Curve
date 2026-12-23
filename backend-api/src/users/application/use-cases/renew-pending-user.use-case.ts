import {
  ConflictException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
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

@Injectable()
export class RenewPendingUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly clientRole: ClientRoleService,
  ) {}

  async execute(
    existingUser: User,
    registration: CreateUserDto,
    tenantId?: string,
  ): Promise<StandardResponse<RegistrationSummary>> {
    await this.assertPending(existingUser);
    await this.assertSameOwner(existingUser, registration);

    const savedUser = await this.saveProfile(existingUser, registration);
    await this.replaceIdentity(savedUser, registration.password);
    await this.clientRole.assign(savedUser.id, tenantId);

    return new StandardResponse(
      true,
      isOtpEnabled()
        ? 'Actualizamos tu cuenta pendiente. Revisa tu correo para confirmar.'
        : 'Cuenta actualizada y activada. Ya puedes iniciar sesión.',
      toRegistrationSummary(savedUser),
      HttpStatus.OK,
    );
  }

  private async assertPending(existingUser: User): Promise<void> {
    const cognitoStatus = await this.cognito.adminGetUserStatus(
      existingUser.email,
    );
    const isPendingVerification =
      cognitoStatus === 'UNCONFIRMED' || cognitoStatus === null;

    if (
      !isPendingVerification ||
      (await this.clientRole.hasStaffRole(existingUser.id))
    ) {
      throw new ConflictException(
        'El correo electrónico ingresado ya está registrado. Por favor, utiliza otro. 😅',
      );
    }
  }

  private async assertSameOwner(
    existingUser: User,
    registration: CreateUserDto,
  ): Promise<void> {
    if (existingUser.dniNumber !== registration.dniNumber) {
      throw new ConflictException(
        'El correo ya tiene una cuenta pendiente con otra cédula.',
      );
    }

    const phoneOwner = await this.userRepository.findByPhone(
      registration.phone,
    );
    if (phoneOwner && phoneOwner.id !== existingUser.id) {
      throw new ConflictException(
        'El teléfono ingresado ya está registrado. Por favor, utiliza otro.',
      );
    }
  }

  private async saveProfile(
    existingUser: User,
    registration: CreateUserDto,
  ): Promise<User> {
    const { name, lastname, phone, birthdate, gender, photo } = registration;
    const savedUser = await this.userRepository.save(
      Object.assign(existingUser, {
        name,
        lastname,
        phone,
        birthdate,
        gender,
        photo: photo ?? existingUser.photo,
      }),
    );
    await this.userRepository.clearOtpChallenge(savedUser.id);
    return savedUser;
  }

  private async replaceIdentity(user: User, password: string): Promise<void> {
    try {
      await this.cognito.adminDeleteUser(user.email);
      await registerClientIdentity(this.cognito, user, password);
    } catch (error) {
      AppLogger.error('Cognito re-signup error for existing user', error);
      throw new ServiceUnavailableException(
        isOtpEnabled()
          ? 'No se pudo reenviar el código de verificación. Por favor, intenta de nuevo en unos minutos.'
          : 'No se pudo activar la cuenta en el sistema de autenticación. Por favor, intenta de nuevo.',
      );
    }
  }
}
