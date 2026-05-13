import {
  ConflictException, Inject, Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { HttpStatus } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { handleUniqueConstraintError } from 'src/common/helpers/error-handler/error-handler';
import { hashPassword } from 'src/common/helpers/password-helper/password-helper';
import { CognitoService } from 'src/cognito/cognito.service';
import { CreateUserDto } from '../../dto/create-user.dto';
import { USER_REPOSITORY, UserRepositoryPort } from '../../domain/ports/user.repository.port';

// PostgreSQL unique/FK constraint codes
const DB_CONSTRAINT_CODES = new Set(['23505', '23503']);

function normalizeEcuadorPhone(phone: string): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith('+593')) return `0${value.slice(4)}`;
  if (value.startsWith('593')) return `0${value.slice(3)}`;
  return value;
}

@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(createUserDto: CreateUserDto): Promise<StandardResponse<any>> {
    const plainPassword = createUserDto.password;
    createUserDto.phone = normalizeEcuadorPhone(createUserDto.phone);

    // ── Check if user already exists but is unconfirmed in Cognito ─────────
    const existingUser = await this.userRepository.findByEmail(createUserDto.email);
    if (existingUser) {
      const cognitoStatus = await this.cognito.adminGetUserStatus(existingUser.email);
      const isPendingVerification = cognitoStatus === 'UNCONFIRMED' || cognitoStatus === null;

      if (isPendingVerification) {
        if (existingUser.dniNumber !== createUserDto.dniNumber) {
          throw new ConflictException('El correo ya tiene una cuenta pendiente con otra cédula.');
        }

        const phoneOwner = await this.userRepository.findByPhone(createUserDto.phone);
        if (phoneOwner && phoneOwner.id !== existingUser.id) {
          throw new ConflictException('El teléfono ingresado ya está registrado. Por favor, utiliza otro.');
        }

        existingUser.name             = createUserDto.name;
        existingUser.lastname         = createUserDto.lastname;
        existingUser.phone            = createUserDto.phone;
        existingUser.birthdate        = createUserDto.birthdate;
        existingUser.gender           = createUserDto.gender;
        existingUser.photo            = createUserDto.photo ?? existingUser.photo;
        existingUser.password         = await hashPassword(plainPassword);
        existingUser.smsOtp           = null;
        existingUser.smsOtpExpiresAt  = null;
        const savedUser = await this.userRepository.save(existingUser);

        let cognitoError: string | null = null;
        try {
          await this.cognito.adminDeleteUser(savedUser.email);
          await this.cognito.signUp(savedUser.email, plainPassword, savedUser.role, savedUser.dniNumber, savedUser.phone);
        } catch (e: any) {
          cognitoError = e?.message ?? 'Error al reenviar verificación';
        }

        return new StandardResponse(
          true,
          cognitoError
            ? `Actualizamos tu cuenta pendiente, pero no pudimos reenviar el código: ${cognitoError}`
            : 'Actualizamos tu cuenta pendiente. Revisa tu correo para confirmar.',
          { userId: savedUser.id, email: savedUser.email, requiresVerification: true, cognitoError },
          HttpStatus.OK,
        );
      }
      throw new ConflictException('El correo electrónico ingresado ya está registrado. Por favor, utiliza otro. 😅');
    }

    // ── Create in DB ────────────────────────────────────────────────────────
    try {
      createUserDto.password = await hashPassword(plainPassword);
      const newUser   = this.userRepository.create(createUserDto);
      const savedUser = await this.userRepository.save(newUser);

      // ── Register in Cognito — triggers OTP verification email ───────────
      let cognitoError: string | null = null;
      try {
        await this.cognito.signUp(savedUser.email, plainPassword, savedUser.role, savedUser.dniNumber, savedUser.phone);
      } catch (cognitoErr: any) {
        cognitoError = cognitoErr?.message ?? 'Error al enviar el correo de verificación';
        console.error('Cognito signUp error:', cognitoErr.name, cognitoErr.message);
      }

      const message = cognitoError
        ? `Cuenta creada, pero no pudimos enviar el correo: ${cognitoError}`
        : '¡Cuenta creada! Revisa tu correo para confirmar.';

      return new StandardResponse(
        true,
        message,
        { userId: savedUser.id, email: savedUser.email, requiresVerification: true, cognitoError },
        HttpStatus.CREATED,
      );
    } catch (error: any) {
      // DB unique/FK constraint
      if (DB_CONSTRAINT_CODES.has(error.code)) {
        throw new ConflictException(handleUniqueConstraintError(error));
      }
      // Already an HttpException (from the check above)
      if (error.status) throw error;
      console.error('Unexpected error creating user:', error);
      throw new InternalServerErrorException('Error inesperado al crear el usuario.');
    }
  }
}
