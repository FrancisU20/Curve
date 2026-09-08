import type { User, UserRegisterRequest, UserRegisterResponse, UserUpdateRequest } from '@/types';
import { api, BASE_URL } from './api';
import { uploadFile }    from './file-asset.service';
import { TENANT_ID }     from '@/config/tenant';

export interface PublicMember {
  name:       string;
  lastname:   string;
  photo:      string | null;
  activePlan: { name: string } | null;
}

export interface PaginatedUsersResponse {
  users: User[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export const userService = {
  getPaginated: async (params: { page: number; limit: number; search?: string }): Promise<PaginatedUsersResponse> => {
    const res = await api.get('/users', { params: { page: params.page, limit: params.limit, search: params.search || undefined } });
    const body = res.data.data ?? res.data;
    return { ...body, users: (body.users ?? []) as User[] };
  },

  register: async (data: UserRegisterRequest): Promise<UserRegisterResponse> => {
    const res = await api.post('/users', data);
    return res.data.data ?? res.data;
  },

  getById: async (id: string): Promise<User> => {
    const res = await api.get(`/users/${id}`);
    return res.data.data ?? res.data;
  },

  update: async (id: string, data: UserUpdateRequest & { dniNumber?: string }): Promise<User> => {
    const res = await api.patch(`/users/${id}`, data);
    return (res.data.data ?? res.data) as User;
  },

  // Reemplaza el conjunto de roles de esta usuaria en el tenant activo (no
  // agrega uno: fija exactamente cuáles quedan). Solo admin.
  setRoles: async (id: string, roles: string[]): Promise<{ roles: string[] }> => {
    const res = await api.patch(`/users/${id}/roles`, { roles });
    return res.data.data ?? res.data;
  },

  resetPassword: async (id: string): Promise<{ temporaryPassword: string }> => {
    const res = await api.post(`/users/${id}/reset-password`);
    return res.data.data ?? res.data;
  },

  syncCognito: async (id: string): Promise<{ synced: boolean; message: string }> => {
    const res = await api.post(`/users/${id}/sync-cognito`);
    const data = res.data.data ?? res.data;
    return { ...data, message: res.data.message };
  },

  deleteAccount: async (id: string): Promise<void> => {
    await api.delete(`/users/${id}`);
  },

  uploadPhoto: async (uri: string, dniNumber?: string): Promise<string> => {
    return uploadFile(uri, 'clients-photos', dniNumber ?? '');
  },

  // Sin auth — usado por la página pública /verify/[id]. tenantId es
  // obligatorio: acota "plan activo" a la empresa dueña de este QR, no a
  // cualquier tenant donde la persona tenga plan activo.
  findPublic: async (id: string): Promise<PublicMember> => {
    const res = await fetch(`${BASE_URL}/users/public/${id}?tenantId=${TENANT_ID}`);
    if (!res.ok) throw new Error('Miembro no encontrado');
    const json = await res.json();
    return json.data as PublicMember;
  },
};
