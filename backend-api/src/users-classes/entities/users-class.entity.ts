import { Class } from 'src/classes/entities/class.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { UserClassStatus } from 'src/common/constants/status.enum';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('users_classes') // Nombre de la tabla en la base de datos
export class UserClass {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' }) // Relación con Users
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Class, { nullable: false, onDelete: 'CASCADE' }) // Relación con Classes
  @JoinColumn({ name: 'class_id' })
  class: Class;

  // Qué plan financió esta reserva. Nullable: reservas históricas de antes
  // de esta columna quedan vinculadas por un backfill de mejor esfuerzo que
  // no siempre puede resolverse; toda reserva nueva siempre la fija.
  @ManyToOne(() => UsersPlan, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'users_plan_id' })
  usersPlan: UsersPlan | null;

  @Column({
    type: 'char',
    length: 1,
    name: 'status',
    comment: 'A (Scheduled), C (Completed), X (Cancelled)',
  })
  status: UserClassStatus;

  @Column({
    type: 'varchar',
    length: 12,
    name: 'attendance_status',
    default: 'UNKNOWN',
  })
  attendanceStatus: 'UNKNOWN' | 'ATTENDED' | 'NO_SHOW';

  @Column({ type: 'timestamptz', name: 'attendance_marked_at', nullable: true })
  attendanceMarkedAt: Date | null;

  // FK real a users(id) ON DELETE SET NULL a nivel de base (ver
  // ArchiveLegacyAnalyticsAndCloseSchemaGaps1789346591852); se mantiene como
  // uuid plano aquí porque este bloque de asistencia se va a extraer a
  // class_attendances (Fase 2), donde sí se modelará como relación.
  @Column({ type: 'uuid', name: 'attendance_marked_by', nullable: true })
  attendanceMarkedBy: string | null;

  @Column({ type: 'timestamptz', name: 'cancelled_at', nullable: true })
  cancelledAt: Date | null;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
