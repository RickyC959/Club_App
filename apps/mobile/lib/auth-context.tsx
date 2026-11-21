import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient, setMobileToken, clearMobileToken } from './api';
import { storage } from './storage';

interface User {
  id: string;
  email: string;
  edu_email?: string | null;
  name: string;
  avatar_url?: string | null;
  active_hub_id?: string | null;
  calendar_sync_token: string;
  interest_tags: string[];
  age_confirmed?: boolean;
  marketing_emails_subscribed?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, name?: string, eduEmail?: string, ageConfirmed?: boolean) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  managedClubs: any[];
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  isLoading: true,
  login: async () => false,
  logout: () => {},
  refreshUser: async () => {},
  managedClubs: [],
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [managedClubs, setManagedClubs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function restore() {
      try {
        const storedToken = await storage.getItem('clubhub_token');
        if (storedToken) {
          setToken(storedToken);
          setMobileToken(storedToken);
          const res = await apiClient.GET('/users/me', {});
          if (res.data) {
            setUser(res.data as any);
          }
        }
      } catch {
        // ignore
      } finally {
        setIsLoading(false);
      }
    }
    restore();
  }, []);

  const refreshUser = async () => {
    try {
      const res = await apiClient.GET('/users/me', {});
      if (res.data) {
        setUser(res.data as any);
      }
      const clubsRes = await apiClient.GET('/clubs', {
        params: { query: { managed_only: true } },
      });
      if (clubsRes.data) {
        setManagedClubs(clubsRes.data as any[]);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (token) {
      refreshUser();
    }
  }, [token]);

  const login = async (email: string, name?: string, eduEmail?: string, ageConfirmed?: boolean): Promise<boolean> => {
    try {
      const res = await apiClient.POST('/auth/login', {
        body: {
          email,
          name: name || undefined,
          edu_email: eduEmail || undefined,
          age_confirmed: ageConfirmed,
        },
      });
      const data = res.data as any;
      if (data && data.token) {
        setMobileToken(data.token);
        setToken(data.token);
        setUser(data.user);
        await refreshUser();
        return true;
      }
      return false;
    } catch (err) {
      console.error('Mobile login err:', err);
      return false;
    }
  };

  const logout = () => {
    clearMobileToken();
    setUser(null);
    setToken(null);
    setManagedClubs([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        logout,
        refreshUser,
        managedClubs,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
