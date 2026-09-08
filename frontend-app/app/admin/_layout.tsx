import { View, StyleSheet } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { AdminNavBar } from '@/components/admin/AdminNavBar';
import { AppLoading } from '@/components/common/AppLoading';
import { useAuthStore } from '@/stores/auth.store';
import { colors } from '@/theme';

export default function AdminLayout() {
  const { user, token, storageLoaded } = useAuthStore();

  if (!storageLoaded)         return <AppLoading fullScreen />;
  if (!token || !user)        return <Redirect href="/login" />;
  if (!user.roles.includes('admin'))  return <Redirect href="/unauthorized" />;

  return (
    <View style={styles.container}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="dashboard/index" />
        <Stack.Screen name="user-class/index" />
        <Stack.Screen name="users/index" />
        <Stack.Screen name="clients/index" />
        <Stack.Screen name="catalog/index" />
        <Stack.Screen name="statistics/index" />
      </Stack>
      <AdminNavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white100 },
});
