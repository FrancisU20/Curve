import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { SmsService } from 'src/sms/sms.service';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

export interface ForgotPasswordResult {
  channel: 'email' | 'sms';
  maskedPhone?: string;
}

function normalizeEcuadorPhone(phone: string): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith('+593')) return `0${value.slice(4)}`;
  if (value.startsWith('593')) return `0${value.slice(3)}`;
  return value;
}

@Injectable()
export class ConfirmForgotPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly sms: SmsService,
  ) {}

  /** Step 1: trigger OTP — channel is chosen explicitly by the user */
  async sendOtp(
    email: string,
    channel: 'email' | 'sms' = 'email',
    phone?: string,
  ): Promise<StandardResponse<ForgotPasswordResult>> {
    try {
      if (channel === 'sms') {
        if (!phone?.trim()) {
          throw new BadRequestException('Ingresa tu número de teléfono.');
        }
        const normalizedPhone = normalizeEcuadorPhone(phone);
        const user = await this.userRepository.findByPhone(normalizedPhone);
        if (!user) {
          return new StandardResponse(
            true,
            'Si el teléfono existe, recibirás un código.',
            { channel: 'sms' },
            HttpStatus.OK,
          );
        }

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
          { channel: 'sms', maskedPhone: this.sms.maskPhone(user.phone) },
          HttpStatus.OK,
        );
      }

      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        return new StandardResponse(
          true,
          'Si el correo existe, recibirás un código.',
          { channel: 'email' },
          HttpStatus.OK,
        );
      }

      await this.cognito.forgotPassword(email);
      return new StandardResponse(
        true,
        'Código enviado. Revisa tu correo.',
        { channel: 'email' },
        HttpStatus.OK,
      );
    } catch (error: any) {
      if (error?.status) throw error;
      const cognitoErrors: Record<string, string> = {
        LimitExceededException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
        TooManyRequestsException:
          'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
        NotAuthorizedException:
          'La cuenta está deshabilitada o no puede restablecer la contraseña.',
        UserNotFoundException: 'No encontramos una cuenta con ese correo.',
      };
      const msg =
        cognitoErrors[error?.name] ??
        'Error al enviar el código. Intenta de nuevo.';
      throw new BadRequestException(msg);
    }
  }

  /** Step 2: validate OTP + set new password */
  async confirm(
    email: string,
    code: string,
    newPassword: string,
    channel: 'email' | 'sms' = 'email',
    phone?: string,
  ): Promise<StandardResponse<null>> {
    try {
      if (channel === 'sms') {
        if (!phone?.trim()) {
          throw new BadRequestException('Ingresa tu número de teléfono.');
        }
        const user = await this.userRepository.findByPhone(
          normalizeEcuadorPhone(phone),
        );
        if (!user?.smsOtp) {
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

        await this.cognito.adminSetPermanentPassword(user.email, newPassword);

        user.smsOtp = null;
        user.smsOtpExpiresAt = null;
        await this.userRepository.save(user);

        return new StandardResponse(
          true,
          '¡Contraseña restablecida con éxito!',
          null,
          HttpStatus.OK,
        );
      }

      await this.cognito.confirmForgotPassword(email, code, newPassword);
      return new StandardResponse(
        true,
        '¡Contraseña restablecida con éxito!',
        null,
        HttpStatus.OK,
      );
    } catch (error: any) {
      if (error?.status) throw error;
      const cognitoErrors: Record<string, string> = {
        CodeMismatchException:
          'Código incorrecto. Verifica e intenta de nuevo.',
        ExpiredCodeException: 'El código ha expirado. Solicita uno nuevo.',
        InvalidPasswordException:
          'La contraseña no cumple los requisitos mínimos: debe tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un símbolo especial.',
      };
      const msg =
        cognitoErrors[error?.name] ??
        'Error al restablecer la contraseña. Intenta de nuevo.';
      throw new BadRequestException(msg);
    }
  }
}
