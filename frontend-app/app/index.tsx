// v2
import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/stores/auth.store';
import { AppLoading } from '@/components/common/AppLoading';

export default function RootIndex() {
  const router = useRouter();
  const { user, token, storageLoaded } = useAuthStore();

  useEffect(() => {
    // Wait until AsyncStorage has been fully read before deciding where to go.
    // Without this guard the redirect fires before the stored session is loaded,
    // causing the wrong route on page reload.
    if (!storageLoaded) return;

    if (token && user) {
      const route = user.roles.includes('admin')
        ? '/admin/statistics'
        : '/(client)/dashboard';
      router.replace(route as any);
    } else {
      router.replace('/login');
    }
  }, [storageLoaded, token, user]);

  return <AppLoading fullScreen />;
}
