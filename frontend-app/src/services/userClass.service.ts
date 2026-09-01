import { api } from './api';
import type { UserClass, UserClassCreateRequest } from '@/types';

function normalizeUserClass(raw: any): UserClass {
  return { ...raw, classModel: raw.classModel ?? raw.class ?? null };
}

export const userClassService = {
  getAll: async (userId?: string, classId?: string): Promise<UserClass[]> => {
    const params: Record<string, string> = {};
    if (userId)  params.userId  = userId;
    if (classId) params.classId = classId;
    const res = await api.get('/users-classes', { params });
    const data = res.data.data ?? res.data;
    return Array.isArray(data) ? data.map(normalizeUserClass) : data;
  },

  book: async (data: UserClassCreateRequest): Promise<UserClass> => {
    const res = await api.post('/users-classes', data);
    return normalizeUserClass(res.data.data ?? res.data);
  },

  cancel: async (id: string): Promise<void> => {
    await api.patch(`/users-classes/${id}`, { status: 'X' });
  },

  markAttendance: async (
    id: string,
    status: 'UNKNOWN' | 'ATTENDED' | 'NO_SHOW',
  ): Promise<void> => {
    await api.patch(`/admin/statistics/classes/attendance/${id}`, { status });
  },
};
