import { api } from './api';
import type { ClassModel } from '@/types';

export const classService = {
  getAll: async (): Promise<ClassModel[]> => {
    const res = await api.get('/classes');
    return res.data.data ?? res.data;
  },

  getById: async (id: string): Promise<ClassModel> => {
    const res = await api.get(`/classes/${id}`);
    return res.data.data ?? res.data;
  },
};
