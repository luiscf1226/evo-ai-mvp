import type { TokenStorage } from '@convex-dev/auth/react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const webStorage: TokenStorage = {
  getItem(key) {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(key);
  },
  setItem(key, value) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  },
  removeItem(key) {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  },
};

const nativeStorage: TokenStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
};

/** Tokens use the browser's origin storage on web and the OS keychain on mobile. */
export const authTokenStorage = Platform.OS === 'web' ? webStorage : nativeStorage;
