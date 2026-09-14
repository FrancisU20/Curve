import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { UserClass } from './users-class.entity';
import { User } from 'src/users/entities/user.entity';

/**
 * Solo existe una fila cuando un admin marcó asistencia — su ausencia ES
 * el estado "sin marcar" (antes UNKNOWN explícito en users_classes).
 */
@Entity('class_attendances')
export class ClassAttendance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => UserClass, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'users_class_id' })
  usersClass: UserClass;

  @Column({ type: 'varchar', length: 12 })
  status: 'ATTENDED' | 'NO_SHOW';

  @Column({ type: 'timestamptz', name: 'marked_at' })
  markedAt: Date;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'marked_by' })
  markedBy: User | null;
}
