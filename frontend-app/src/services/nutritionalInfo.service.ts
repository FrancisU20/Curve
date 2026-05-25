import { api } from './api';
import type { NutritionalInfo, NutritionalInfoCreateRequest } from '@/types';

function deserialize(raw: any): NutritionalInfo {
  const nutritionalData =
    typeof raw.userNutritionalData === 'string'
      ? JSON.parse(raw.userNutritionalData)
      : (raw.nutritionalData ?? raw.userNutritionalData ?? {});
  return { ...raw, nutritionalData };
}

export const nutritionalInfoService = {
  getByUser: async (userId: string): Promise<NutritionalInfo | null> => {
    try {
      const res = await api.get(`/users-nutritional-sheets/${userId}`);
      const data = res.data.data ?? res.data;
      if (!data || (Array.isArray(data) && data.length === 0)) return null;
      const raw = Array.isArray(data) ? data[0] : data;
      if (!raw?.id) return null;
      return deserialize(raw);
    } catch (e) {
      console.warn('[nutritionalInfo.getByUser]', e);
      return null;
    }
  },

  create: async (data: NutritionalInfoCreateRequest): Promise<NutritionalInfo> => {
    const res = await api.post('/users-nutritional-sheets', {
      userId: data.userId,
      userNutritionalData: JSON.stringify(data.nutritionalData),
    });
    return deserialize(res.data.data ?? res.data);
  },

  update: async (id: string, data: Partial<NutritionalInfoCreateRequest>): Promise<NutritionalInfo> => {
    const res = await api.patch(`/users-nutritional-sheets/${id}`, {
      userNutritionalData: JSON.stringify(data.nutritionalData),
    });
    return deserialize(res.data.data ?? res.data);
  },
};
