import { api } from './api';
import type { Plan } from '@/types';

// Backend returns numeric fields as strings — parse them
function normalizePlan(raw: any): Plan {
  return {
    ...raw,
    basePrice:      parseFloat(raw.basePrice)      || 0,
    pricePerClass:  parseFloat(raw.pricePerClass)  || 0,
    classesCount:   parseInt(raw.classesCount, 10) || 0,
    classesValidityPeriod: parseInt(raw.classesValidityPeriod, 10) || 0,
  };
}

export { normalizePlan };

export const planService = {
  getAll: async (): Promise<Plan[]> => {
    const res = await api.get('/plans');
    const data = res.data.data ?? res.data;
    return Array.isArray(data) ? data.map(normalizePlan) : data;
  },

  getById: async (id: string): Promise<Plan> => {
    const res = await api.get(`/plans/${id}`);
    return normalizePlan(res.data.data ?? res.data);
  },
};
