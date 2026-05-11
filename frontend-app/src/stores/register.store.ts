import { create } from 'zustand';
import type { UserRegisterRequest } from '@/types';

export type RegisterStep = 1 | 2 | 3 | 4;
export type Gender = 'M' | 'F' | 'X';

interface RegisterData extends Partial<UserRegisterRequest> {
  repeatPassword?: string;
  gender?: Gender;
}

interface RegisterState {
  step: RegisterStep;
  data: RegisterData;
  isLoading: boolean;
  error: string | null;
  setStep: (step: RegisterStep) => void;
  updateData: (partial: RegisterData) => void;
  reset: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const initial: RegisterData = {};

export const useRegisterStore = create<RegisterState>((set) => ({
  step: 1,
  data: initial,
  isLoading: false,
  error: null,

  setStep: (step) => set({ step }),
  updateData: (partial) => set((s) => ({ data: { ...s.data, ...partial } })),
  reset: () => set({ step: 1, data: initial, isLoading: false, error: null }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}));
