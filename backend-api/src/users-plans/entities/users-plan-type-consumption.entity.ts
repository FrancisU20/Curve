import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { UsersPlan } from './users-plan.entity';
import { ExerciseType } from 'src/exercise-types/entities/exercise-type.entity';

/**
 * Espeja plan_type_allocations al momento de la compra: allocatedClasses es
 * una FOTO del cupo contratado (no se relee de plan_type_allocations en
 * caliente), para que editar el plan después no altere retroactivamente el
 * consumo de compras ya hechas. scheduledClasses es el consumo real,
 * incrementado/decrementado por tipo al agendar/cancelar.
 */
@Index('UQ_users_plan_type_consumption', ['usersPlan', 'exerciseType'], {
  unique: true,
})
@Entity('users_plan_type_consumption')
export class UsersPlanTypeConsumption {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UsersPlan, (usersPlan) => usersPlan.consumption, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'users_plan_id' })
  usersPlan: UsersPlan;

  @ManyToOne(() => ExerciseType, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exercise_type_id' })
  exerciseType: ExerciseType;

  @Column({ type: 'int', name: 'allocated_classes' })
  allocatedClasses: number;

  @Column({ type: 'int', name: 'scheduled_classes', default: 0 })
  scheduledClasses: number;
}
