import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users') // Especifica el nombre de la tabla
export class User {
  @PrimaryGeneratedColumn('uuid') // ID generado como UUID
  id: string;

  @Column({ name: 'dni_number', type: 'varchar', length: 50, unique: true })
  dniNumber: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  lastname: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'date' })
  birthdate: Date;

  @Column({ type: 'varchar', length: 20, unique: true }) // Único para evitar duplicados
  phone: string;

  @Column({ type: 'varchar', length: 1 })
  gender: string;

  @Column({ type: 'text', nullable: true }) // Nullable para permitir valores opcionales
  photo: string;

  @Column({ type: 'varchar', length: 255, unique: true }) // Único para evitar correos duplicados
  email: string;

  @Column({
    type: 'enum',
    enum: ['admin', 'client', 'promoter', 'tester'],
    default: 'client',
  })
  role: string;

  @Column({
    type: 'enum', // Usa un tipo ENUM para restringir los valores permitidos
    enum: ['A', 'I'], // 'A' para activo, 'I' para inactivo
    default: 'A',
  })
  status: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  deviceId: string;

  @Column({ name: 'sms_otp', type: 'varchar', length: 6, nullable: true })
  smsOtp: string | null;

  @Column({ name: 'sms_otp_expires_at', type: 'timestamp', nullable: true })
  smsOtpExpiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at' }) // Marca la fecha de creación
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Marca la última fecha de actualización
  updatedAt: Date;
}
