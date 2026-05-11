import { Class } from 'src/classes/entities/class.entity';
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

  @Column({
    type: 'char',
    length: 1,
    name: 'status',
    comment:
      'Status of the class: A (Scheduled), E (Expired), C (Completed), X (Cancelled)',
  }) // Estado de la clase
  status: 'A' | 'E' | 'C' | 'X';
}
