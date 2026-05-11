import { Platform } from 'react-native';
import { useAuthStore } from '@/stores/auth.store';

/**
 * Clears session and navigates to login.
 * On web: forces a full page reload so all in-memory React/Zustand state is cleared.
 * On native: the router handles it externally after this call.
 */
export async function performLogout(): Promise<boolean> {
  await useAuthStore.getState().logout();

  if (Platform.OS === 'web') {
    // Force full reload — clears Zustand, React Query cache, and all component state
    window.location.replace('/login');
    return true; // navigation handled here
  }

  return false; // caller must navigate (router.replace('/login'))
}
