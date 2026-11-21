import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { createApiClient } from '@clubhub/api-client';
import { storage } from './storage';

/**
 * Resolves the backend API base URL based on the runtime environment:
 * 1. EXPO_PUBLIC_API_URL if explicitly set.
 * 2. Metro host LAN IP (Constants.expoConfig.hostUri) when running in development,
 *    allowing physical devices and emulators to connect over local Wi-Fi.
 * 3. 10.0.2.2:8000 on Android emulator (Android's loopback alias to host machine).
 * 4. 127.0.0.1:8000 on iOS simulator and web.
 */
export function getApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
  if (hostUri) {
    const hostIp = hostUri.split(':')[0];
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:8000/api/v1`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api/v1';
  }

  return 'http://127.0.0.1:8000/api/v1';
}

export const API_URL = getApiBaseUrl();

let authToken: string | null = null;

export const apiClient = createApiClient({
  baseUrl: API_URL,
  getToken: async () => {
    if (authToken) return authToken;
    authToken = await storage.getItem('clubhub_token');
    return authToken;
  },
});

export function setMobileToken(token: string) {
  authToken = token;
  storage.setItem('clubhub_token', token);
}

export function clearMobileToken() {
  authToken = null;
  storage.removeItem('clubhub_token');
}
