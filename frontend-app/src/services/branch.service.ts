import { api } from './api';
import { TENANT_ID } from '@/config/tenant';
import type { Branch, BranchExerciseType, ClientBranchSummary } from '@/types';

export interface BranchUpsertRequest {
  name: string;
  color?: string;
}

export const branchService = {
  getAll: async (): Promise<Branch[]> => {
    const res = await api.get('/branches', { params: { tenantId: TENANT_ID } });
    return res.data.data ?? res.data;
  },

  create: async (data: BranchUpsertRequest): Promise<Branch> => {
    const res = await api.post('/branches', { ...data, tenantId: TENANT_ID });
    return res.data.data ?? res.data;
  },

  update: async (id: string, data: BranchUpsertRequest): Promise<Branch> => {
    const res = await api.patch(`/branches/${id}`, data);
    return res.data.data ?? res.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/branches/${id}`);
  },

  getExerciseTypes: async (branchId: string): Promise<BranchExerciseType[]> => {
    const res = await api.get(`/branches/${branchId}/exercise-types`);
    return res.data.data ?? res.data;
  },

  enableExerciseType: async (branchId: string, exerciseTypeId: string): Promise<void> => {
    await api.post(`/branches/${branchId}/exercise-types`, { exerciseTypeId });
  },

  disableExerciseType: async (branchId: string, exerciseTypeId: string): Promise<void> => {
    await api.delete(`/branches/${branchId}/exercise-types/${exerciseTypeId}`);
  },

  // GET /branches/for-client — lectura abierta para cualquier clienta
  // autenticada (ver branches.controller.ts), no /branches a secas (admin).
  getClientSummary: async (): Promise<ClientBranchSummary[]> => {
    const res = await api.get('/branches/for-client', { params: { tenantId: TENANT_ID } });
    return res.data.data ?? res.data;
  },
};
