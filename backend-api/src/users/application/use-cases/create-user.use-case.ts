import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpStatus } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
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
import { isOtpEnabled } from '../otp-challenge.util';
import { toUserProfile } from '../user-profile.mapper';

// PostgreSQL unique/FK constraint codes
const DB_CONSTRAINT_CODES = new Set(['23505', '23503']);

@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  // El registro público nunca deja elegir rol — el catálogo `roles` fija
  // 'client' como el único posible acá. Sin esta fila en user_tenant_roles
  // (fuente real de autorización, ver TenantContextService) el login deja
  // roles=[] y el guard de rutas del cliente manda a /unauthorized aunque
  // Cognito haya autenticado bien — bug real detectado 2026-09-14: el alta
  // nunca escribía esta tabla tras la migración a roles por tenant.
  private async assignClientRole(
    userId: string,
    tenantId?: string,
  ): Promise<void> {
    if (!tenantId) return;
    try {
      const existing = await this.dataSource.query(
        `SELECT 1 FROM user_tenant_roles
         WHERE user_id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [userId, tenantId],
      );
      if (existing.length) return;

      const role: { id: string }[] = await this.dataSource.query(
        `SELECT id FROM roles WHERE code = 'client' AND deleted_at IS NULL LIMIT 1`,
      );
      if (!role.length) {
        AppLogger.error(
          'No se encontró el rol "client" en el catálogo de roles',
          undefined,
          { userId, tenantId },
        );
        return;
      }

      await this.dataSource.query(
        `INSERT INTO user_tenant_roles (user_id, tenant_id, role_id) VALUES ($1, $2, $3)`,
        [userId, tenantId, role[0].id],
      );
    } catch (error) {
      // No se aborta el registro por esto — Cognito y el usuario en BD ya
      // quedaron creados; un admin puede asignar el rol manualmente
      // (admin/clientes) como respaldo si esto llegara a fallar.
      AppLogger.error('Error asignando rol "client" al registrar', error, {
        userId,
        tenantId,
      });
    }
  }

  private async hasStaffRole(userId: string): Promise<boolean> {
    const staffRoles: { id: string }[] = await this.dataSource.query(
      `SELECT utr.id FROM user_tenant_roles utr
       JOIN roles r ON r.id = utr.role_id
       WHERE utr.user_id = $1 AND utr.deleted_at IS NULL AND r.code <> 'client'
       LIMIT 1`,
      [userId],
    );
    return staffRoles.length > 0;
  }

  async execute(
    createUserDto: CreateUserDto,
    tenantId?: string,
  ): Promise<StandardResponse<any>> {
    const plainPassword = createUserDto.password;
    const otpEnabled = isOtpEnabled();
    createUserDto.phone = toLocalPhone(createUserDto.phone);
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

      if (
        isPendingVerification &&
        !(await this.hasStaffRole(existingUser.id))
      ) {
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
        const savedUser = await this.userRepository.save(existingUser);
        await this.userRepository.clearOtpChallenge(savedUser.id);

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

        await this.assignClientRole(savedUser.id, tenantId);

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
      const newUser = this.userRepository.create(toUserProfile(createUserDto));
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

    await this.assignClientRole(savedUser.id, tenantId);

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
