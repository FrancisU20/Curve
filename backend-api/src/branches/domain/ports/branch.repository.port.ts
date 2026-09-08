import { Branch } from '../../entities/branch.entity';
import { BranchExerciseType } from '../../entities/branch-exercise-type.entity';

export const BRANCH_REPOSITORY = Symbol('BRANCH_REPOSITORY');

export interface BranchRepositoryPort {
  save(branch: Partial<Branch>): Promise<Branch>;
  findAll(tenantId?: string): Promise<Branch[]>;
  findById(id: string): Promise<Branch | null>;
  update(branch: Branch, changes: Partial<Branch>): Promise<Branch>;
  deleteById(id: string): Promise<void>;

  findExerciseTypesByBranch(branchId: string): Promise<BranchExerciseType[]>;
  findCapability(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<BranchExerciseType | null>;
  addExerciseType(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<BranchExerciseType>;
  removeExerciseType(branchId: string, exerciseTypeId: string): Promise<void>;
}
