import { createApiClient } from '@clubhub/api-client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export const apiClient = createApiClient({
  baseUrl: API_BASE_URL,
  getToken: () => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('clubhub_token');
    }
    return null;
  },
});

export function setAuthToken(token: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('clubhub_token', token);
    const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `clubhub_token=${encodeURIComponent(token)}; path=/; max-age=2592000; SameSite=Lax${secureFlag}`;
  }
}

export function removeAuthToken() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('clubhub_token');
    localStorage.removeItem('clubhub_user');
    document.cookie = 'clubhub_token=; path=/; max-age=0; SameSite=Lax';
  }
}

export function getStoredUser() {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem('clubhub_user');
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
  }
  return null;
}
