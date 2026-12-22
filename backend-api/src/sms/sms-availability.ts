import { BadRequestException } from '@nestjs/common';

export function assertSmsAvailable(): void {
  if (process.env.SMS_ENABLED !== 'true') {
    throw new BadRequestException(
      'El envío por SMS no está disponible. Usa tu correo electrónico.',
    );
  }
}
