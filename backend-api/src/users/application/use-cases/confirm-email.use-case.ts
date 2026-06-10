import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { SmsService } from 'src/sms/sms.service';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

function normalizeEcuadorPhone(phone: string): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith('+593')) return `0${value.slice(4)}`;
  if (value.startsWith('593')) return `0${value.slice(3)}`;
  return value;
}

@Injectable()
export class ConfirmEmailUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly sms: SmsService,
  ) {}

  async execute(email: string, code: string): Promise<StandardResponse<null>> {
    try {
      await this.cognito.confirmSignUp(email, code);
      const user = await this.userRepository.findByEmail(email);
      if (user?.phone) {
        await this.cognito.adminMarkEmailAndPhoneVerified(
          user.email,
          user.phone,
        );
      }
      return new StandardResponse(
        true,
        '¡Cuenta confirmada! Ya puedes iniciar sesión.',
        null,
        HttpStatus.OK,
      );
    } catch (error: any) {
      const cognitorErrors: Record<string, string> = {
        CodeMismatchException:
          'Código incorrecto. Verifica e intenta de nuevo.',
        ExpiredCodeException: 'El código ha expirado. Solicita uno nuevo.',
        AliasExistsException: 'Este correo ya está confirmado.',
        NotAuthorizedException: 'Este correo ya fue confirmado.',
        LimitExceededException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
        TooManyRequestsException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
      };
      const msg =
        cognitorErrors[error?.name] ?? 'Error al confirmar el correo.';
      throw new BadRequestException(msg);
    }
  }

  async resend(email: string): Promise<StandardResponse<null>> {
    try {
      await this.cognito.resendConfirmationCode(email);
      return new StandardResponse(
        true,
        'Código reenviado. Revisa tu correo.',
        null,
        HttpStatus.OK,
      );
    } catch (error: any) {
      const cognitoErrors: Record<string, string> = {
        UserNotFoundException: 'No encontramos una cuenta con ese correo.',
        NotAuthorizedException: 'Esta cuenta ya fue confirmada.',
        LimitExceededException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
        TooManyRequestsException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
      };
      const msg =
        cognitoErrors[error?.name] ??
        'Error al reenviar el código. Intenta de nuevo.';
      throw new BadRequestException(msg);
    }
  }

  async sendPhoneCode(
    email: string,
    phone: string,
  ): Promise<StandardResponse<{ maskedPhone: string }>> {
    try {
      if (!phone?.trim()) {
        throw new BadRequestException('Ingresa tu número de teléfono.');
      }
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }
      const normalizedPhone = normalizeEcuadorPhone(phone);
      const cognitoStatus = await this.cognito.adminGetUserStatus(user.email);
      if (cognitoStatus === 'CONFIRMED') {
        throw new BadRequestException('Esta cuenta ya fue confirmada.');
      }
      const phoneOwner = await this.userRepository.findByPhone(normalizedPhone);
      if (phoneOwner && phoneOwner.id !== user.id) {
        throw new ConflictException(
          'El teléfono ingresado ya está registrado. Por favor, utiliza otro.',
        );
      }

      user.phone = normalizedPhone;

      const otp = this.sms.generateOtp();
      user.smsOtp = await argon2.hash(otp, {
        memoryCost: 1024,
        timeCost: 1,
        parallelism: 1,
      });
      user.smsOtpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await this.userRepository.save(user);

      await this.sms.sendSms(
        user.phone,
        `Codigo Curve Pilates: ${otp}. Valido 15 min.`,
      );

      return new StandardResponse(
        true,
        'Código enviado a tu celular.',
        { maskedPhone: this.sms.maskPhone(user.phone) },
        HttpStatus.OK,
      );
    } catch (error: any) {
      if (error?.status) throw error;
      throw new BadRequestException(
        'Error al enviar el código por teléfono. Intenta de nuevo.',
      );
    }
  }

  async confirmPhone(
    email: string,
    code: string,
  ): Promise<StandardResponse<null>> {
    try {
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }
      if (!user.smsOtp) {
        throw new BadRequestException('Solicita un código nuevo.');
      }
      if (!user.smsOtpExpiresAt || new Date() > user.smsOtpExpiresAt) {
        throw new BadRequestException(
          'El código ha expirado. Solicita uno nuevo.',
        );
      }
      const otpValid = await argon2.verify(user.smsOtp, code);
      if (!otpValid) {
        throw new BadRequestException(
          'Código incorrecto. Verifica e intenta de nuevo.',
        );
      }

      await this.cognito.adminConfirmSignUp(user.email);
      await this.cognito.adminMarkEmailAndPhoneVerified(user.email, user.phone);

      user.smsOtp = null;
      user.smsOtpExpiresAt = null;
      await this.userRepository.save(user);

      return new StandardResponse(
        true,
        '¡Cuenta confirmada! Ya puedes iniciar sesión.',
        null,
        HttpStatus.OK,
      );
    } catch (error: any) {
      if (error?.status) throw error;
      throw new BadRequestException(
        'Error al confirmar el teléfono. Intenta de nuevo.',
      );
    }
  }
}
