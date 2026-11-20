import { createApiClient } from '@clubhub/api-client';
import { storage } from './storage';

// In Expo, use 127.0.0.1 on simulator, LAN IP on physical device
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1';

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
