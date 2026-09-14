import { View, StyleSheet } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { ClientNavBar } from '@/components/client/ClientNavBar';
import { AppLoading } from '@/components/common/AppLoading';
import { useAuthStore } from '@/stores/auth.store';
import { ClientThemeProvider } from '@/theme/ThemeContext';
import { colors } from '@/theme';

const ALLOWED_ROLES = ['client', 'promoter', 'tester'];

export default function ClientLayout() {
  const { user, token, storageLoaded } = useAuthStore();

  if (!storageLoaded)                                            return <AppLoading fullScreen />;
  if (!token || !user)                                           return <Redirect href="/login" />;
  if (!user.roles.some((r) => ALLOWED_ROLES.includes(r)))        return <Redirect href="/unauthorized" />;

  return (
    <ClientThemeProvider>
    <View style={styles.container}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="dashboard/index" />
        <Stack.Screen name="class/index" />
        <Stack.Screen name="user-class/index" />
        <Stack.Screen name="nutritional-info/index" />
        <Stack.Screen name="nutritional-info/pdf/index" />
        <Stack.Screen name="my-account/index" />
        <Stack.Screen name="plans/index" />
        <Stack.Screen name="payment/index" />
        <Stack.Screen name="contact/index" />
        <Stack.Screen name="digital-id/index" />
      </Stack>
      <ClientNavBar />
    </View>
    </ClientThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white100 },
});
