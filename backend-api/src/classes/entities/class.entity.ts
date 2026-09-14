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
import { Schedule } from 'src/schedules/entities/schedule.entity';

@Entity('classes')
export class Class {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @ManyToOne(() => Schedule, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'schedule_id' })
  schedule: Schedule;

  @Column({
    type: 'int',
    name: 'available_classes',
    default: 8,
  })
  availableClasses: number;

  @Column({
    type: 'date',
    name: 'class_date',
    nullable: false, // Si siempre debe haber una fecha para la clase
  })
  classDate: string; // Usamos string porque TypeORM maneja `date` como cadenas
}
