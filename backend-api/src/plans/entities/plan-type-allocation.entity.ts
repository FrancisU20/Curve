import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Plan } from './plan.entity';
import { ExerciseType } from 'src/exercise-types/entities/exercise-type.entity';

/**
 * Cupos de clases que un plan otorga POR tipo de ejercicio. El "tipo" del
 * plan (tradicional/aqua/mix) no es una columna: se deriva de cuántas filas
 * tiene un plan (1 = ese tipo, 2+ = mix). Reemplaza el classesCount único
 * que tenía Plan.
 *
 * exerciseType puede ser null: significa "cualquier tipo" (plan maestro, un
 * único pool de cupos compartido). Un plan maestro es siempre una sola fila
 * comodín, nunca se mezcla con filas de tipo específico (se valida en la
 * aplicación, ver validate-plan-type-allocations.ts).
 */
@Index('UQ_plan_type_allocation', ['plan', 'exerciseType'], { unique: true })
@Index('UQ_plan_type_allocation_wildcard', ['plan'], {
  unique: true,
  where: 'exercise_type_id IS NULL',
})
@Entity('plan_type_allocations')
export class PlanTypeAllocation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Plan, (plan) => plan.allocations, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;

  @ManyToOne(() => ExerciseType, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exercise_type_id' })
  exerciseType: ExerciseType | null;

  @Column({ type: 'int', name: 'classes_count' })
  classesCount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
