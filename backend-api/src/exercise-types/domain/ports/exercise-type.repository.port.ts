import { ExerciseType } from '../../entities/exercise-type.entity';

export const EXERCISE_TYPE_REPOSITORY = Symbol('EXERCISE_TYPE_REPOSITORY');

export interface ExerciseTypeRepositoryPort {
  save(exerciseType: Partial<ExerciseType>): Promise<ExerciseType>;
  findAll(tenantId?: string): Promise<ExerciseType[]>;
  findById(id: string): Promise<ExerciseType | null>;
  findByTenantAndCode(
    tenantId: string,
    code: string,
  ): Promise<ExerciseType | null>;
  update(
    exerciseType: ExerciseType,
    changes: Partial<ExerciseType>,
  ): Promise<ExerciseType>;
  deleteById(id: string): Promise<void>;
}
