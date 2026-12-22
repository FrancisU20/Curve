import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as argon2 from 'argon2';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';
import { SmsService } from 'src/sms/sms.service';
import { toLocalPhone } from 'src/common/helpers/phone.helper';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';
import { isOtpEnabled, verifyAndConsumeOtp } from '../otp-challenge.util';

const PHONE_CONFIRMATION_NOT_ALLOWED =
  'No es posible confirmar esta cuenta por teléfono.';

@Injectable()
export class ConfirmEmailUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly cognito: CognitoService,
    private readonly sms: SmsService,
    @InjectDataSource() private readonly dataSource: DataSource,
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
    if (!isOtpEnabled()) {
      throw new ForbiddenException(PHONE_CONFIRMATION_NOT_ALLOWED);
    }

    try {
      if (!phone?.trim()) {
        throw new BadRequestException('Ingresa tu número de teléfono.');
      }
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }
      const normalizedPhone = toLocalPhone(phone);
      const cognitoStatus = await this.cognito.adminGetUserStatus(user.email);
      if (cognitoStatus === 'CONFIRMED') {
        throw new BadRequestException('Esta cuenta ya fue confirmada.');
      }
      if (cognitoStatus !== 'UNCONFIRMED') {
        throw new ForbiddenException(PHONE_CONFIRMATION_NOT_ALLOWED);
      }
      const phoneOwner = await this.userRepository.findByPhone(normalizedPhone);
      if (phoneOwner && phoneOwner.id !== user.id) {
        throw new ConflictException(
          'El teléfono ingresado ya está registrado. Por favor, utiliza otro.',
        );
      }

      user.phone = normalizedPhone;
      await this.userRepository.save(user);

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
      const result = await verifyAndConsumeOtp(this.dataSource, user.id, code);
      if (!result.ok) {
        const messages = {
          not_found: 'Solicita un código nuevo.',
          expired: 'El código ha expirado. Solicita uno nuevo.',
          invalid: 'Código incorrecto. Verifica e intenta de nuevo.',
        };
        throw new BadRequestException(messages[result.reason ?? 'invalid']);
      }

      await this.cognito.adminConfirmSignUp(user.email);
      await this.cognito.adminMarkEmailAndPhoneVerified(user.email, user.phone);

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
