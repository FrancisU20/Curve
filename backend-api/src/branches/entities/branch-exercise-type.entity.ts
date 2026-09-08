import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Branch } from './branch.entity';
import { ExerciseType } from 'src/exercise-types/entities/exercise-type.entity';

@Index('UQ_branch_exercise_type', ['branch', 'exerciseType'], {
  unique: true,
})
@Entity('branch_exercise_types')
export class BranchExerciseType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Branch, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch: Branch;

  @ManyToOne(() => ExerciseType, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exercise_type_id' })
  exerciseType: ExerciseType;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
