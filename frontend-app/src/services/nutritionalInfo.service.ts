import { api } from './api';
import { TENANT_ID } from '@/config/tenant';
import type { NutritionalInfo, NutritionalInfoCreateRequest } from '@/types';

function deserialize(raw: any): NutritionalInfo {
  const nutritionalData =
    typeof raw.userNutritionalData === 'string'
      ? JSON.parse(raw.userNutritionalData)
      : (raw.nutritionalData ?? raw.userNutritionalData ?? {});
  return { ...raw, nutritionalData };
}

export const nutritionalInfoService = {
  // GET /:id ahora significa siempre "id de ficha" (el backend corrigió el
  // contrato ambiguo que antes leía :id como userId aquí pero como id de
  // ficha en PATCH/DELETE). "Más reciente de este usuario" vive en su
  // propia ruta /latest, acotada además por tenant.
  getByUser: async (userId: string): Promise<NutritionalInfo | null> => {
    try {
      const res = await api.get('/users-nutritional-sheets/latest', {
        params: { userId, tenantId: TENANT_ID },
      });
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
      tenantId: TENANT_ID,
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
