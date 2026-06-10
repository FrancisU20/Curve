import { api } from './api';
import type {
  ConfirmForgotPasswordRequest,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  LoginRequest,
  LoginResponse,
  LoginSuccessResponse,
} from '@/types';

export const authService = {
  login: async (data: LoginRequest): Promise<LoginResponse> => {
    const res  = await api.post('/users/login', data);
    const body = res.data.data ?? res.data;
    if (body?.challengeName === 'NEW_PASSWORD_REQUIRED') return body;
    return body as LoginSuccessResponse;
  },

  completeNewPassword: async (email: string, newPassword: string, session: string): Promise<LoginSuccessResponse> => {
    const res = await api.post('/users/complete-new-password', { email, newPassword, session });
    return (res.data.data ?? res.data) as LoginSuccessResponse;
  },

  refreshToken: async (refreshToken: string): Promise<{ accessToken: string }> => {
    const res = await api.post('/users/refresh-token', { refreshToken });
    return res.data.data ?? res.data;
  },

  confirmEmail: async (email: string, code: string): Promise<void> => {
    await api.post('/users/confirm-email', { email, code });
  },

  resendConfirmation: async (email: string): Promise<void> => {
    await api.post('/users/resend-confirmation', { email });
  },

  sendPhoneConfirmation: async (email: string, phone: string): Promise<{ maskedPhone: string }> => {
    const res = await api.post('/users/send-phone-confirmation', { email, phone });
    return res.data.data ?? res.data;
  },

  confirmPhone: async (email: string, code: string): Promise<void> => {
    await api.post('/users/confirm-phone', { email, code });
  },

  updateRegisterEmail: async (oldEmail: string, newEmail: string, password: string): Promise<{ email: string; cognitoError: string | null }> => {
    const res = await api.post('/users/update-register-email', { oldEmail, newEmail, password });
    return res.data.data ?? res.data;
  },

  forgotPassword: async (data: ForgotPasswordRequest): Promise<ForgotPasswordResponse> => {
    const res = await api.post('/users/forgot-password', data);
    return (res.data.data ?? res.data) as ForgotPasswordResponse;
  },

  notifyNewPassword: async (email: string, channel: 'sms' | 'email'): Promise<void> => {
    await api.post('/users/notify-new-password', { email, channel });
  },

  confirmForgotPassword: async (data: ConfirmForgotPasswordRequest): Promise<void> => {
    await api.post('/users/confirm-forgot-password', data);
  },
};
