import { api, BASE_URL } from './api';
import { TENANT_ID } from '@/config/tenant';
import type { Tenant } from '@/types';

export const tenantService = {
  // Autenticado — usado dentro del portal cliente/admin.
  getCurrent: async (): Promise<Tenant> => {
    const res = await api.get(`/tenants/${TENANT_ID}`);
    return res.data.data ?? res.data;
  },

  // Sin auth (endpoint público) — usado por /verify/[id], que se abre desde
  // un QR sin sesión iniciada.
  getCurrentPublic: async (): Promise<Tenant> => {
    const res = await fetch(`${BASE_URL}/tenants/${TENANT_ID}`);
    if (!res.ok) throw new Error('No se pudo obtener la empresa');
    const json = await res.json();
    return json.data ?? json;
  },
};
