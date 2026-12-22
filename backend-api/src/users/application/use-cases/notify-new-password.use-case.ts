import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { assertSmsAvailable } from 'src/sms/sms-availability';
import { SmsService } from 'src/sms/sms.service';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class NotifyNewPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
    private readonly sms: SmsService,
  ) {}

  async execute(
    email: string,
    channel: 'sms' | 'email',
  ): Promise<StandardResponse<null>> {
    if (channel !== 'sms') {
      return new StandardResponse(true, 'OK', null, HttpStatus.OK);
    }
    assertSmsAvailable();
    try {
      const user = await this.userRepository.findByEmail(email);
      if (!user?.phone) {
        throw new BadRequestException(
          'No tienes un número de teléfono registrado.',
        );
      }
      await this.sms.sendSms(
        user.phone,
        `Hola ${user.name}, ingresa a la app Curve Pilates y crea tu nueva contraseña para activar tu cuenta.`,
      );
      return new StandardResponse(
        true,
        'Instrucciones enviadas por SMS.',
        null,
        HttpStatus.OK,
      );
    } catch (error) {
      if (error.status) throw error;
      throw new BadRequestException(
        'No se pudo enviar la notificación por SMS. Intenta de nuevo.',
      );
    }
  }
}
