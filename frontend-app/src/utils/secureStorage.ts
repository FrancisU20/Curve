import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// Tokens de sesión (access/refresh) son credenciales, no datos de perfil —
// en nativo van a SecureStore (Keychain en iOS, Keystore cifrado en
// Android), no a AsyncStorage (texto plano sin cifrar en disco). Web no
// tiene un almacén equivalente a nivel de SO, así que ahí sigue usando
// AsyncStorage (localStorage), igual que el resto del ecosistema Expo.
const isNative = Platform.OS !== 'web';

export const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    if (isNative) return SecureStore.setItemAsync(key, value);
    return AsyncStorage.setItem(key, value);
  },

  async getItem(key: string): Promise<string | null> {
    if (isNative) return SecureStore.getItemAsync(key);
    return AsyncStorage.getItem(key);
  },

  async removeItem(key: string): Promise<void> {
    if (isNative) return SecureStore.deleteItemAsync(key);
    return AsyncStorage.removeItem(key);
  },

  async multiRemove(keys: string[]): Promise<void> {
    if (isNative) {
      await Promise.all(keys.map((k) => SecureStore.deleteItemAsync(k)));
      return;
    }
    await AsyncStorage.multiRemove(keys);
  },
};
