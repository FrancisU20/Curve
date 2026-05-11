import { api } from './api';
import type { LoginRequest, LoginResponse, User } from '@/types';

export const authService = {
  login: async (data: LoginRequest): Promise<LoginResponse> => {
    const res  = await api.post('/users/login', data);
    const body = res.data.data ?? res.data;
    if (body?.challengeName === 'NEW_PASSWORD_REQUIRED') return body;
    return body as User;
  },

  completeNewPassword: async (email: string, newPassword: string, session: string): Promise<User> => {
    const res = await api.post('/users/complete-new-password', { email, newPassword, session });
    return (res.data.data ?? res.data) as User;
  },

  confirmEmail: async (email: string, code: string): Promise<void> => {
    await api.post('/users/confirm-email', { email, code });
  },

  resendConfirmation: async (email: string): Promise<void> => {
    await api.post('/users/resend-confirmation', { email });
  },

  updateRegisterEmail: async (oldEmail: string, newEmail: string, password: string): Promise<{ email: string; cognitoError: string | null }> => {
    const res = await api.post('/users/update-register-email', { oldEmail, newEmail, password });
    return res.data.data ?? res.data;
  },

  forgotPassword: async (email: string): Promise<void> => {
    await api.post('/users/forgot-password', { email });
  },

  confirmForgotPassword: async (email: string, code: string, newPassword: string): Promise<void> => {
    await api.post('/users/confirm-forgot-password', { email, code, newPassword });
  },
};
