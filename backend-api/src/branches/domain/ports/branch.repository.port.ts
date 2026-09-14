import { Branch } from '../../entities/branch.entity';
import { BranchExerciseType } from '../../entities/branch-exercise-type.entity';

export const BRANCH_REPOSITORY = Symbol('BRANCH_REPOSITORY');

// Un (branch, exerciseType) aparece aquí solo si tiene al menos una Class
// futura con cupo — lo que el switcher de la app cliente usa para decidir
// "reservable ahora" vs. "Próximamente" (la carga de Class es manual).
export interface BranchExerciseTypeAvailability {
  branchId: string;
  exerciseTypeId: string;
}

export interface BranchRepositoryPort {
  save(branch: Partial<Branch>): Promise<Branch>;
  findAll(tenantId?: string): Promise<Branch[]>;
  findById(id: string): Promise<Branch | null>;
  update(branch: Branch, changes: Partial<Branch>): Promise<Branch>;
  deleteById(id: string): Promise<void>;

  findExerciseTypesByBranch(branchId: string): Promise<BranchExerciseType[]>;
  findActiveExerciseTypesForBranches(
    branchIds: string[],
  ): Promise<BranchExerciseType[]>;
  findUpcomingAvailability(
    branchIds: string[],
  ): Promise<BranchExerciseTypeAvailability[]>;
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
