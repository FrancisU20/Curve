import axios from 'axios';
import { Platform } from 'react-native';
import { TENANT_ID } from '@/config/tenant';
import { secureStorage } from '@/utils/secureStorage';

// || (no ??): Expo/Metro inlinea EXPO_PUBLIC_* en build. Si la variable no
// se pasó o un build cacheado la inlineó como "", process.env.X es "" (no
// undefined) — ?? no cae al fallback con "", y BASE_URL="" hace que axios
// resuelva las rutas contra el propio origen (mismo dominio del frontend),
// que "responde" 200 con el index.html de la SPA en vez de la API real.
export const BASE_URL     = process.env.EXPO_PUBLIC_API_URL || 'https://api.curvexperience.com';
export const FRONTEND_URL = process.env.EXPO_PUBLIC_FRONTEND_URL || 'https://curvexperience.com';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const token = await secureStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['X-Tenant-Id'] = TENANT_ID;
  return config;
});

// ─── Token refresh logic ──────────────────────────────────────────────────────

let isRefreshing = false;
type QueueItem = { resolve: (token: string) => void; reject: (err: unknown) => void };
let failedQueue: QueueItem[] = [];

function processQueue(error: unknown, token?: string) {
  const queue = failedQueue;
  failedQueue = [];
  queue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token!);
  });
}

async function forceLogout() {
  const { useAuthStore } = await import('@/stores/auth.store');
  await useAuthStore.getState().logout();

  if (Platform.OS === 'web') {
    window.location.replace('/login?expired=1');
  } else {
    const { router } = await import('expo-router');
    router.replace({ pathname: '/login', params: { expired: '1' } } as any);
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status !== 401 || originalRequest._retry || originalRequest.url?.includes('/users/login')) {
      const data = error.response?.data;
      const rawMessage = data?.message ?? data?.error ?? error.message;
      const message = Array.isArray(rawMessage)
        ? rawMessage.join('\n')
        : typeof rawMessage === 'string'
        ? rawMessage
        : 'Error inesperado. Intenta nuevamente.';
      return Promise.reject(new Error(message));
    }

    // If already refreshing, queue this request
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      }).catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = await secureStorage.getItem('refresh_token');

      if (!refreshToken) {
        processQueue(error);
        await forceLogout();
        return Promise.reject(error);
      }

      const res = await axios.post(`${BASE_URL}/users/refresh-token`, { refreshToken });
      const newAccessToken: string = res.data?.data?.accessToken ?? res.data?.accessToken;

      if (!newAccessToken) throw new Error('No access token in refresh response');

      const { useAuthStore } = await import('@/stores/auth.store');
      await useAuthStore.getState().updateToken(newAccessToken);

      processQueue(undefined, newAccessToken);
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError);
      await forceLogout();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

