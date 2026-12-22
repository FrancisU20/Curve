import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as argon2 from 'argon2';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { assertSmsAvailable } from 'src/sms/sms-availability';
import { SmsService } from 'src/sms/sms.service';
import { toLocalPhone } from 'src/common/helpers/phone.helper';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';
import { verifyAndConsumeOtp } from '../otp-challenge.util';

export interface ForgotPasswordResult {
  channel: 'email' | 'sms';
  maskedPhone?: string;
}

@Injectable()
export class ConfirmForgotPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly sms: SmsService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** Step 1: trigger OTP — channel is chosen explicitly by the user */
  async sendOtp(
    email: string,
    channel: 'email' | 'sms' = 'email',
    phone?: string,
  ): Promise<StandardResponse<ForgotPasswordResult>> {
    try {
      if (channel === 'sms') {
        assertSmsAvailable();
        if (!phone?.trim()) {
          throw new BadRequestException('Ingresa tu número de teléfono.');
        }
        const normalizedPhone = toLocalPhone(phone);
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
        const hashedOtp = await argon2.hash(otp, {
          memoryCost: 1024,
          timeCost: 2, // argon2 exige >= 2; con 1 el hash fallaba siempre
          parallelism: 1,
        });
        await this.userRepository.setOtpChallenge(
          user.id,
          hashedOtp,
          new Date(Date.now() + 15 * 60 * 1000),
        );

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
        assertSmsAvailable();
        if (!phone?.trim()) {
          throw new BadRequestException('Ingresa tu número de teléfono.');
        }
        const user = await this.userRepository.findByPhone(toLocalPhone(phone));
        if (!user) {
          throw new BadRequestException('Solicita un código nuevo.');
        }
        const result = await verifyAndConsumeOtp(
          this.dataSource,
          user.id,
          code,
        );
        if (!result.ok) {
          const messages = {
            not_found: 'Solicita un código nuevo.',
            expired: 'El código ha expirado. Solicita uno nuevo.',
            invalid: 'Código incorrecto. Verifica e intenta de nuevo.',
          };
          throw new BadRequestException(messages[result.reason ?? 'invalid']);
        }

        await this.cognito.adminSetPermanentPassword(user.email, newPassword);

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
