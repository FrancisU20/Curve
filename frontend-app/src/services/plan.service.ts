import { api } from './api';
import { TENANT_ID } from '@/config/tenant';
import type { Plan, PlanTypeAllocation } from '@/types';

function normalizeAllocation(raw: any): PlanTypeAllocation {
  return { ...raw, classesCount: parseInt(raw.classesCount, 10) || 0 };
}

// Backend returns numeric fields as strings — parse them
function normalizePlan(raw: any): Plan {
  return {
    ...raw,
    basePrice:      parseFloat(raw.basePrice)      || 0,
    pricePerClass:  parseFloat(raw.pricePerClass)  || 0,
    classesValidityPeriod: parseInt(raw.classesValidityPeriod, 10) || 0,
    allocations: Array.isArray(raw.allocations) ? raw.allocations.map(normalizeAllocation) : [],
  };
}

export { normalizePlan };

// Total de clases del plan sumando todos los tipos — reemplaza el antiguo
// plan.classesCount único.
export function totalPlanClasses(plan: Plan): number {
  return plan.allocations.reduce((sum, a) => sum + a.classesCount, 0);
}

export const planService = {
  getAll: async (): Promise<Plan[]> => {
    const res = await api.get('/plans', { params: { tenantId: TENANT_ID } });
    const data = res.data.data ?? res.data;
    return Array.isArray(data) ? data.map(normalizePlan) : data;
  },

  getById: async (id: string): Promise<Plan> => {
    const res = await api.get(`/plans/${id}`);
    return normalizePlan(res.data.data ?? res.data);
  },
};
