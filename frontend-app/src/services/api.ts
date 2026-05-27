import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

export const BASE_URL     = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.curvexperience.com';
export const FRONTEND_URL = process.env.EXPO_PUBLIC_FRONTEND_URL ?? 'https://curvexperience.com';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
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
      const refreshToken = await AsyncStorage.getItem('refresh_token');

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

// ─── Image helpers ────────────────────────────────────────────────────────────

async function compressImage(uri: string): Promise<string> {
  try {
    if (Platform.OS === 'web' && (uri.startsWith('blob:') || uri.startsWith('data:'))) {
      return uri;
    }
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1200 } }],
      { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG },
    );
    return result.uri;
  } catch {
    return uri;
  }
}

export async function uploadFile(
  uri: string,
  folderPath = 'clients-photos',
  identifier = '',
): Promise<string> {
  const compressedUri = await compressImage(uri);

  const token    = await AsyncStorage.getItem('auth_token');
  const filename = 'upload.jpg';
  const mimeType = 'image/jpeg';

  const formData = new FormData();

  if (Platform.OS === 'web') {
    const blobRes = await fetch(compressedUri);
    const blob    = await blobRes.blob();
    formData.append('file', blob, filename);
  } else {
    formData.append('file', { uri: compressedUri, name: filename, type: mimeType } as unknown as Blob);
  }

  const s3Path = identifier ? `${folderPath}/${identifier}` : folderPath;
  formData.append('data', JSON.stringify({ path: s3Path }));

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}/file-asset`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.message ?? 'Error al subir archivo');
  }

  const json = await response.json();
  return json.data?.path ?? json.path;
}
