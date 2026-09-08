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
import { toLocalEcuador } from 'src/common/helpers/phone.helper';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { handleUniqueConstraintError } from 'src/common/helpers/error-handler/error-handler';
import { CognitoService } from 'src/cognito/cognito.service';
import { CreateUserDto } from '../../dto/create-user.dto';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';

// PostgreSQL unique/FK constraint codes
const DB_CONSTRAINT_CODES = new Set(['23505', '23503']);

function isOtpEnabled(): boolean {
  return process.env.OTP_ENABLED !== 'false';
}

@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(createUserDto: CreateUserDto): Promise<StandardResponse<any>> {
    const plainPassword = createUserDto.password;
    const otpEnabled = isOtpEnabled();
    createUserDto.phone = toLocalEcuador(createUserDto.phone);
    createUserDto.email = createUserDto.email.trim().toLowerCase();

    // ── Check if user already exists but is unconfirmed in Cognito ─────────
    const existingUser = await this.userRepository.findByEmail(
      createUserDto.email,
    );
    if (existingUser) {
      const cognitoStatus = await this.cognito.adminGetUserStatus(
        existingUser.email,
      );
      const isPendingVerification =
        cognitoStatus === 'UNCONFIRMED' || cognitoStatus === null;

      if (isPendingVerification) {
        if (existingUser.dniNumber !== createUserDto.dniNumber) {
          throw new ConflictException(
            'El correo ya tiene una cuenta pendiente con otra cédula.',
          );
        }

        const phoneOwner = await this.userRepository.findByPhone(
          createUserDto.phone,
        );
        if (phoneOwner && phoneOwner.id !== existingUser.id) {
          throw new ConflictException(
            'El teléfono ingresado ya está registrado. Por favor, utiliza otro.',
          );
        }

        existingUser.name = createUserDto.name;
        existingUser.lastname = createUserDto.lastname;
        existingUser.phone = createUserDto.phone;
        existingUser.birthdate = createUserDto.birthdate;
        existingUser.gender = createUserDto.gender;
        existingUser.photo = createUserDto.photo ?? existingUser.photo;
        existingUser.smsOtp = null;
        existingUser.smsOtpExpiresAt = null;
        const savedUser = await this.userRepository.save(existingUser);

        try {
          await this.cognito.adminDeleteUser(savedUser.email);
          if (otpEnabled) {
            await this.cognito.signUp(
              savedUser.email,
              plainPassword,
              'client',
              savedUser.dniNumber,
              savedUser.phone,
            );
          } else {
            await this.cognito.adminCreateConfirmedUser(
              savedUser.email,
              plainPassword,
              'client',
              savedUser.dniNumber,
              savedUser.phone,
            );
          }
        } catch (e: any) {
          AppLogger.error('Cognito re-signup error for existing user', e);
          throw new ServiceUnavailableException(
            otpEnabled
              ? 'No se pudo reenviar el código de verificación. Por favor, intenta de nuevo en unos minutos.'
              : 'No se pudo activar la cuenta en el sistema de autenticación. Por favor, intenta de nuevo.',
          );
        }

        return new StandardResponse(
          true,
          otpEnabled
            ? 'Actualizamos tu cuenta pendiente. Revisa tu correo para confirmar.'
            : 'Cuenta actualizada y activada. Ya puedes iniciar sesión.',
          {
            userId: savedUser.id,
            email: savedUser.email,
            requiresVerification: otpEnabled,
          },
          HttpStatus.OK,
        );
      }
      throw new ConflictException(
        'El correo electrónico ingresado ya está registrado. Por favor, utiliza otro. 😅',
      );
    }

    // ── Create in DB ────────────────────────────────────────────────────────
    let savedUser: User;
    try {
      const newUser = this.userRepository.create(createUserDto);
      savedUser = await this.userRepository.save(newUser);
    } catch (error: any) {
      if (DB_CONSTRAINT_CODES.has(error.code)) {
        throw new ConflictException(handleUniqueConstraintError(error));
      }
      if (error instanceof HttpException) throw error;
      AppLogger.error('Unexpected error creating user', error);
      throw new InternalServerErrorException(
        'Error inesperado al crear el usuario.',
      );
    }

    // ── Register in Cognito — failure rolls back the DB user ─────────────────
    // El registro público nunca permite elegir rol (CreateUserDto no lo
    // expone); el rol real de la clienta vive en user_tenant_roles, no en
    // Cognito, así que este atributo siempre es 'client' en este flujo.
    try {
      if (otpEnabled) {
        await this.cognito.signUp(
          savedUser.email,
          plainPassword,
          'client',
          savedUser.dniNumber,
          savedUser.phone,
        );
      } else {
        await this.cognito.adminCreateConfirmedUser(
          savedUser.email,
          plainPassword,
          'client',
          savedUser.dniNumber,
          savedUser.phone,
        );
      }
    } catch (cognitoErr: any) {
      AppLogger.error('Cognito signUp error, rolling back DB user', cognitoErr);
      await this.userRepository.deleteById(savedUser.id).catch((e) =>
        AppLogger.error('Rollback failed for user', e, {
          userId: savedUser.id,
        }),
      );
      throw new ServiceUnavailableException(
        otpEnabled
          ? 'No se pudo enviar el correo de verificación. Por favor, intenta de nuevo.'
          : 'No se pudo activar la cuenta en el sistema de autenticación. Por favor, intenta de nuevo.',
      );
    }

    return new StandardResponse(
      true,
      otpEnabled
        ? '¡Cuenta creada! Revisa tu correo para confirmar.'
        : '¡Cuenta creada! Ya puedes iniciar sesión.',
      {
        userId: savedUser.id,
        email: savedUser.email,
        requiresVerification: otpEnabled,
      },
      HttpStatus.CREATED,
    );
  }
}
