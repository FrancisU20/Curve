import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

/**
 * A lo sumo un desafío OTP vigente por usuario (user_id único) — mismo
 * comportamiento que antes tenían users.sms_otp/sms_otp_expires_at, ahora
 * en su propia tabla: la identidad ya no se reescribe en cada envío de
 * código. Enviar un código nuevo reemplaza el anterior (upsert), no
 * acumula historial.
 */
@Entity('user_otp_challenges')
export class UserOtpChallenge {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 255 })
  code: string;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
