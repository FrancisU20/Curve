import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('users_plans') // Nombre de la tabla en la base de datos
export class UsersPlan {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' }) // Relación con la tabla Users
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Plan, { nullable: false, onDelete: 'CASCADE' }) // Relación con la tabla Plans
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;

  @Column({ type: 'date', name: 'plan_start', nullable: false }) // Fecha de inicio del plan
  planStart: Date;

  @Column({ type: 'date', name: 'plan_end', nullable: false }) // Fecha de fin del plan
  planEnd: Date;

  @Column({
    type: 'int',
    name: 'scheduled_classes',
    default: 0, // Valor inicial predeterminado
  }) // Número de clases asistidas
  scheduledClasses: number;

  @Column({
    type: 'char',
    length: 1,
    name: 'status',
    comment: 'A (Active), I (Inactive), C (Completed), E (Expired)',
    default: 'I', // Valor inicial predeterminado
  }) // Estado del plan (activo, inactivo, completado, expirado)
  status: 'A' | 'I' | 'C' | 'E';

  @Column({ type: 'varchar', name: 'payment_photo', length: 255 })
  paymentPhoto: string;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;
}
