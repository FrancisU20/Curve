import { DataSource } from 'typeorm';
import * as argon2 from 'argon2';
import { UserOtpChallenge } from '../entities/user-otp-challenge.entity';

// Forma plana en vez de unión discriminada por `ok`: con
// strictNullChecks:false (tsconfig de este proyecto) el angostamiento de
// tipos sobre `if (!result.ok)` no es confiable, así que `reason` queda
// simplemente opcional en vez de depender de que TS infiera la rama
// correcta.
export interface OtpVerifyResult {
  ok: boolean;
  reason?: 'not_found' | 'expired' | 'invalid';
}

/**
 * Verifica y consume (borra) el desafío OTP de un usuario en una sola
 * transacción con lock pesimista sobre esa fila. Antes de esto,
 * confirmPhone/confirm(sms) leían el desafío, verificaban con argon2 y
 * recién después lo borraban — tres pasos sueltos, sin nada que impidiera
 * que dos confirmaciones concurrentes con el MISMO código correcto
 * pasaran ambas antes de que cualquiera alcanzara a borrarlo. Impacto real
 * bajo (Cognito ya responde "ya confirmado" ante un reintento), pero era
 * el mismo hueco de patrón que el resto de esta serie de fixes.
 *
 * Un código incorrecto o expirado NO consume el desafío — se puede seguir
 * reintentando hasta que expire, igual que antes de este cambio.
 *
 * La llamada a Cognito queda fuera de esta transacción a propósito: mejor
 * pedir un código nuevo en el caso raro de que Cognito falle justo después
 * de un código válido, que mantener una transacción de BD abierta durante
 * una llamada de red externa.
 */
export async function verifyAndConsumeOtp(
  dataSource: DataSource,
  userId: string,
  plainCode: string,
): Promise<OtpVerifyResult> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const challengeRepo = queryRunner.manager.getRepository(UserOtpChallenge);
    const challenge = await challengeRepo.findOne({
      where: { user: { id: userId } },
      lock: { mode: 'pessimistic_write' },
    });

    if (!challenge) {
      await queryRunner.commitTransaction();
      return { ok: false, reason: 'not_found' };
    }
    if (new Date() > challenge.expiresAt) {
      await queryRunner.commitTransaction();
      return { ok: false, reason: 'expired' };
    }

    const valid = await argon2.verify(challenge.code, plainCode);
    if (!valid) {
      await queryRunner.commitTransaction();
      return { ok: false, reason: 'invalid' };
    }

    await challengeRepo.delete({ id: challenge.id });
    await queryRunner.commitTransaction();
    return { ok: true };
  } catch (error) {
    await queryRunner.rollbackTransaction();
    throw error;
  } finally {
    await queryRunner.release();
  }
}

export function isOtpEnabled(): boolean {
  return process.env.OTP_ENABLED !== 'false';
}
