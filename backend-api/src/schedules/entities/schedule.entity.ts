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
import { Branch } from 'src/branches/entities/branch.entity';
import { ExerciseType } from 'src/exercise-types/entities/exercise-type.entity';

@Entity('schedules') // Nombre de la tabla en la base de datos
export class Schedule {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  // FK compuesta (branch_id, exercise_type_id) → branch_exercise_types en la
  // migración: a nivel de BD es imposible crear un horario de un tipo que
  // esa sucursal no tenga registrado. "Registrado" no es lo mismo que
  // "activo ahora mismo" (branch_exercise_types.is_active) — esa parte se
  // valida en create-schedule.use-case.ts.
  @ManyToOne(() => Branch, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch: Branch;

  @ManyToOne(() => ExerciseType, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exercise_type_id' })
  exerciseType: ExerciseType;

  @Column({
    type: 'char',
    length: 1,
    name: 'day_category', // Usamos un nombre más claro
    comment: 'Day category: H for holiday, W for weekday, and S for weekend',
  }) // Categoría del día (feriado, laborable, fin de semana)
  dayCategory: 'H' | 'W' | 'S'; // Se permiten solo estas opciones

  @Column({ type: 'time', name: 'start_hour' }) // Hora de inicio
  startHour: string;

  @Column({ type: 'time', name: 'end_hour' }) // Hora de fin
  endHour: string;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
