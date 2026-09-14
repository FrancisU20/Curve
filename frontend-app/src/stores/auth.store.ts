import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { secureStorage } from '@/utils/secureStorage';
import { authService } from '@/services/auth.service';
import type { User, LoginRequest, LoginResponse, LoginSuccessResponse } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  storageLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  login: (data: LoginRequest) => Promise<LoginResponse | null>;
  setSession: (response: LoginSuccessResponse) => Promise<void>;
  logout: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
  setUser: (user: User) => void;
  updateToken: (accessToken: string) => Promise<void>;
  clearError: () => void;
}

// access/refresh token son credenciales — van a SecureStore en nativo (ver
// secureStorage.ts). auth_user es solo el perfil para pintar la UI sin
// esperar un round-trip, no un secreto — se queda en AsyncStorage.
async function storeSession(response: LoginSuccessResponse) {
  const { accessToken, refreshToken, ...user } = response;
  await secureStorage.setItem('auth_token',    accessToken);
  await secureStorage.setItem('refresh_token', refreshToken);
  await AsyncStorage.setItem('auth_user',      JSON.stringify(user));
  return user as User;
}

async function clearSession() {
  await secureStorage.multiRemove(['auth_token', 'refresh_token']);
  await AsyncStorage.removeItem('auth_user');
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  storageLoaded: false,
  isLoading: false,
  error: null,

  login: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authService.login(data);
      if ((response as any).challengeName) {
        set({ isLoading: false });
        return response;
      }
      const user = await storeSession(response as LoginSuccessResponse);
      set({ user, token: (response as LoginSuccessResponse).accessToken, isLoading: false, storageLoaded: true });
      return response;
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false });
      return null;
    }
  },

  setSession: async (response) => {
    const user = await storeSession(response);
    set({ user, token: response.accessToken, storageLoaded: true });
  },

  logout: async () => {
    await clearSession();
    set({ user: null, token: null, storageLoaded: true });
  },

  loadFromStorage: async () => {
    try {
      const token   = await secureStorage.getItem('auth_token');
      const userStr = await AsyncStorage.getItem('auth_user');
      if (token && userStr) {
        // JWT has exactly 3 dot-separated segments — UUID tokens are invalid
        const isJwt = token.split('.').length === 3;
        if (!isJwt) {
          await clearSession();
          set({ storageLoaded: true });
          return;
        }
        const raw = JSON.parse(userStr);
        if (raw && typeof raw === 'object') {
          set({ token, user: raw as User });
        }
      }
    } catch {
      await clearSession();
    } finally {
      set({ storageLoaded: true });
    }
  },

  setUser: (user) => {
    AsyncStorage.setItem('auth_user', JSON.stringify(user));
    set({ user });
  },

  updateToken: async (accessToken) => {
    await secureStorage.setItem('auth_token', accessToken);
    set({ token: accessToken });
  },

  clearError: () => set({ error: null }),
}));
