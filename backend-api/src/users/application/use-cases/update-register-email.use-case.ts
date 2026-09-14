import {
  ConflictException,
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class UpdateRegisterEmailUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(
    oldEmail: string,
    newEmail: string,
    password: string,
  ): Promise<StandardResponse<any>> {
    try {
      newEmail = newEmail.trim().toLowerCase();
      const user = await this.userRepository.findByEmail(oldEmail);
      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }

      const existing = await this.userRepository.findByEmail(newEmail);
      if (existing && existing.id !== user.id) {
        throw new ConflictException('Este correo ya está en uso.');
      }

      // Update email in DB
      user.email = newEmail;
      await this.userRepository.save(user);

      // Remove old Cognito user (no-op if not found)
      await this.cognito.adminDeleteUser(oldEmail);

      // SignUp with new email → triggers OTP email
      let cognitoError: boolean = false;
      try {
        await this.cognito.signUp(
          newEmail,
          password,
          'client',
          user.dniNumber,
          user.phone,
        );
      } catch {
        cognitoError = true;
      }

      const message = cognitoError
        ? 'Correo actualizado, pero no se pudo enviar el código de verificación. Solicita uno nuevo desde la app.'
        : '¡Correo actualizado! Revisa tu bandeja de entrada.';

      return new StandardResponse(
        true,
        message,
        { email: newEmail, cognitoError },
        HttpStatus.OK,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      )
        throw error;
      // Respaldo de UQ_users_email_active contra el mismo chequeo sin lock
      // de más arriba.
      if (error?.code === '23505') {
        throw new ConflictException('Este correo ya está en uso.');
      }
      throw new InternalServerErrorException(
        'Error interno al actualizar el correo. Intenta de nuevo.',
      );
    }
  }
}
