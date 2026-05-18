import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '@/services/auth.service';
import type { User, LoginRequest, LoginResponse, LoginSuccessResponse } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  storageLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  login: (data: LoginRequest) => Promise<LoginResponse | null>;
  setLoggedInUser: (user: User) => Promise<void>;
  logout: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
  setUser: (user: User) => void;
  clearError: () => void;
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
      // If Cognito returns a challenge, don't log in yet — let the screen handle it
      if ((response as any).challengeName) {
        set({ isLoading: false });
        return response;
      }
      const { accessToken, ...user } = response as LoginSuccessResponse;
      await AsyncStorage.setItem('auth_token', accessToken);
      await AsyncStorage.setItem('auth_user', JSON.stringify(user));
      set({ user: user as User, token: accessToken, isLoading: false, storageLoaded: true });
      return response;
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false });
      return null;
    }
  },

  setLoggedInUser: async (user) => {
    await AsyncStorage.setItem('auth_token', user.id);
    await AsyncStorage.setItem('auth_user', JSON.stringify(user));
    set({ user, token: user.id, storageLoaded: true });
  },

  logout: async () => {
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('auth_user');
    set({ user: null, token: null, storageLoaded: true });
  },

  loadFromStorage: async () => {
    try {
      const token   = await AsyncStorage.getItem('auth_token');
      const userStr = await AsyncStorage.getItem('auth_user');
      if (token && userStr) {
        const raw = JSON.parse(userStr);
        if (raw && typeof raw === 'object') {
          set({ token, user: raw as User });
        }
      }
    } catch {
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('auth_user');
    } finally {
      set({ storageLoaded: true });
    }
  },

  setUser: (user) => {
    AsyncStorage.setItem('auth_user', JSON.stringify(user));
    set({ user });
  },

  clearError: () => set({ error: null }),
}));
