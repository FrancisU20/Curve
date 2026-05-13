import { api, uploadFile } from './api';
import type { User, UserRegisterRequest, UserRegisterResponse, UserUpdateRequest } from '@/types';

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

  resetPassword: async (id: string): Promise<{ temporaryPassword: string }> => {
    const res = await api.post(`/users/${id}/reset-password`);
    return res.data.data ?? res.data;
  },

  deleteAccount: async (id: string): Promise<void> => {
    await api.delete(`/users/${id}`);
  },

  uploadPhoto: async (uri: string, dniNumber?: string): Promise<string> => {
    return uploadFile(uri, 'clients-photos', dniNumber ?? '');
  },
};
