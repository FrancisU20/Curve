import { create } from 'zustand';
import { userService } from '@/services/user.service';
import type { ClientBranchSummary } from '@/types';

interface BranchState {
  selectedBranchId: string | null;
  selectedBranchColor: string | null;
  selectedExerciseTypeId: string | null;
  selectedExerciseTypeColor: string | null;
  initialized: boolean;
  initFromUser: (
    userId: string,
    activeBranchId: string | null,
    branches: ClientBranchSummary[],
  ) => void;
  selectBranch: (
    userId: string,
    branchId: string,
    branches: ClientBranchSummary[],
  ) => void;
  selectExerciseType: (typeId: string | null, color: string | null) => void;
}

// Si nadie eligió sucursal todavía, se prefiere una que ya tenga algo
// reservable hoy — evita abrir en una sucursal recién activada y vacía.
function pickDefaultBranch(branches: ClientBranchSummary[]): string | null {
  if (!branches.length) return null;
  const reservable = branches.find((b) =>
    b.exerciseTypes.some((t) => t.hasUpcomingClasses),
  );
  return (reservable ?? branches[0]).id;
}

// Con 1 solo tipo activo no hay nada que elegir — null es la señal para no
// mostrar el selector de tipo, solo el chip identificador.
function pickDefaultType(branch: ClientBranchSummary | undefined): string | null {
  if (!branch || branch.exerciseTypes.length <= 1) return null;
  const reservable = branch.exerciseTypes.find((t) => t.hasUpcomingClasses);
  return (reservable ?? branch.exerciseTypes[0])?.id ?? null;
}

// El color "efectivo" de tipo para efectos de theming no depende de que
// haya un selector visible: con 1 solo tipo igual se usa su color, aunque
// selectedExerciseTypeId se quede en null (nada que elegir en la UI).
function resolveTypeColor(
  branch: ClientBranchSummary | undefined,
  typeId: string | null,
): string | null {
  if (!branch) return null;
  if (typeId) return branch.exerciseTypes.find((t) => t.id === typeId)?.color ?? null;
  if (branch.exerciseTypes.length === 1) return branch.exerciseTypes[0].color;
  return null;
}

export const useBranchStore = create<BranchState>((set, get) => ({
  selectedBranchId: null,
  selectedBranchColor: null,
  selectedExerciseTypeId: null,
  selectedExerciseTypeColor: null,
  initialized: false,

  initFromUser: (userId, activeBranchId, branches) => {
    if (get().initialized || !branches.length) return;
    const savedStillValid =
      activeBranchId && branches.some((b) => b.id === activeBranchId)
        ? activeBranchId
        : null;
    const branchId = savedStillValid ?? pickDefaultBranch(branches);
    const branch = branches.find((b) => b.id === branchId);
    const typeId = pickDefaultType(branch);
    set({
      selectedBranchId: branchId,
      selectedBranchColor: branch?.color ?? null,
      selectedExerciseTypeId: typeId,
      selectedExerciseTypeColor: resolveTypeColor(branch, typeId),
      initialized: true,
    });
    // Solo persiste si tuvo que auto-elegir — si ya venía del perfil, no
    // hay nada nuevo que guardar.
    if (!savedStillValid && branchId) {
      userService.update(userId, { activeBranchId: branchId }).catch(() => {});
    }
  },

  selectBranch: (userId, branchId, branches) => {
    const branch = branches.find((b) => b.id === branchId);
    const typeId = pickDefaultType(branch);
    set({
      selectedBranchId: branchId,
      selectedBranchColor: branch?.color ?? null,
      selectedExerciseTypeId: typeId,
      selectedExerciseTypeColor: resolveTypeColor(branch, typeId),
    });
    userService.update(userId, { activeBranchId: branchId }).catch(() => {});
  },

  selectExerciseType: (typeId, color) =>
    set({ selectedExerciseTypeId: typeId, selectedExerciseTypeColor: color }),
}));
