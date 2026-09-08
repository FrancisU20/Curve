import { api }          from './api';
import { TENANT_ID }    from '@/config/tenant';
import { uploadFile }  from './file-asset.service';
import { normalizePlan } from './plan.service';
import type { UserPlan, UserPlanCreateRequest } from '@/types';

function normalizeConsumptionRow(raw: any) {
  return {
    ...raw,
    allocatedClasses: parseInt(raw.allocatedClasses, 10) || 0,
    scheduledClasses: parseInt(raw.scheduledClasses, 10) || 0,
  };
}

function normalizeUserPlan(raw: any): UserPlan {
  return {
    ...raw,
    plan: raw.plan ? normalizePlan(raw.plan) : raw.plan,
    consumption: Array.isArray(raw.consumption) ? raw.consumption.map(normalizeConsumptionRow) : [],
  };
}

export const userPlanService = {
  getAll: async (userId?: string): Promise<UserPlan[]> => {
    const params: Record<string, string> = { tenantId: TENANT_ID };
    if (userId) params.userId = userId;
    const res = await api.get('/users-plans', { params });
    const data = res.data.data ?? res.data;
    return Array.isArray(data) ? data.map(normalizeUserPlan) : data;
  },

  getById: async (id: string): Promise<UserPlan> => {
    const res = await api.get(`/users-plans/${id}`);
    return normalizeUserPlan(res.data.data ?? res.data);
  },

  create: async (data: UserPlanCreateRequest): Promise<UserPlan> => {
    const res = await api.post('/users-plans', data);
    return normalizeUserPlan(res.data.data ?? res.data);
  },

  update: async (id: string, data: { status?: string; planId?: string }): Promise<UserPlan> => {
    const res = await api.patch(`/users-plans/${id}`, data);
    return normalizeUserPlan(res.data.data ?? res.data);
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/users-plans/${id}`);
  },

  uploadPaymentPhoto: async (uri: string, dniNumber?: string): Promise<string> => {
    return uploadFile(uri, 'clients-payments', dniNumber ?? '');
  },
};
