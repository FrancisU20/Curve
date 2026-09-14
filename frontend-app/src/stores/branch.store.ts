import { create } from 'zustand';
import { userService } from '@/services/user.service';
import type { ClientBranchSummary } from '@/types';

interface BranchState {
  selectedBranchId: string | null;
  selectedExerciseTypeId: string | null;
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
  selectExerciseType: (typeId: string | null) => void;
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

export const useBranchStore = create<BranchState>((set, get) => ({
  selectedBranchId: null,
  selectedExerciseTypeId: null,
  initialized: false,

  initFromUser: (userId, activeBranchId, branches) => {
    if (get().initialized || !branches.length) return;
    const savedStillValid =
      activeBranchId && branches.some((b) => b.id === activeBranchId)
        ? activeBranchId
        : null;
    const branchId = savedStillValid ?? pickDefaultBranch(branches);
    const branch = branches.find((b) => b.id === branchId);
    set({
      selectedBranchId: branchId,
      selectedExerciseTypeId: pickDefaultType(branch),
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
    set({
      selectedBranchId: branchId,
      selectedExerciseTypeId: pickDefaultType(branch),
    });
    userService.update(userId, { activeBranchId: branchId }).catch(() => {});
  },

  selectExerciseType: (typeId) => set({ selectedExerciseTypeId: typeId }),
}));
