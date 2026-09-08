import { api } from './api';
import { TENANT_ID } from '@/config/tenant';
import type { ExerciseType } from '@/types';

export interface ExerciseTypeUpsertRequest {
  code: string;
  name: string;
  color?: string;
}

export const exerciseTypeService = {
  getAll: async (): Promise<ExerciseType[]> => {
    const res = await api.get('/exercise-types', { params: { tenantId: TENANT_ID } });
    return res.data.data ?? res.data;
  },

  create: async (data: ExerciseTypeUpsertRequest): Promise<ExerciseType> => {
    const res = await api.post('/exercise-types', { ...data, tenantId: TENANT_ID });
    return res.data.data ?? res.data;
  },

  update: async (id: string, data: Partial<ExerciseTypeUpsertRequest>): Promise<ExerciseType> => {
    const res = await api.patch(`/exercise-types/${id}`, data);
    return res.data.data ?? res.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/exercise-types/${id}`);
  },
};
