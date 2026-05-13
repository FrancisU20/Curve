import { ConflictException, HttpStatus, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { USER_REPOSITORY, UserRepositoryPort } from '../../domain/ports/user.repository.port';

@Injectable()
export class UpdateRegisterEmailUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
  ) {}

  async execute(oldEmail: string, newEmail: string, password: string): Promise<StandardResponse<any>> {
    try {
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
      let cognitoError: string | null = null;
      try {
        await this.cognito.signUp(newEmail, password, user.role, user.dniNumber, user.phone);
      } catch (e: any) {
        cognitoError = e?.message ?? 'Error al enviar el correo de verificación';
      }

      const message = cognitoError
        ? `Correo actualizado, pero hubo un error al enviar el OTP: ${cognitoError}`
        : '¡Correo actualizado! Revisa tu bandeja de entrada.';

      return new StandardResponse(true, message, { email: newEmail, cognitoError }, HttpStatus.OK);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new InternalServerErrorException(error.message ?? 'Error al actualizar el correo.');
    }
  }
}
