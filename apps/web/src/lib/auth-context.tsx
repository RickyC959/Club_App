'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient, setAuthToken, removeAuthToken, getStoredUser } from './api';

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

interface ClubSummary {
  id: string;
  name: string;
  slug: string;
  avatar_url?: string | null;
  user_role?: string | null;
  pending_collab_count?: number;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  managedClubs: ClubSummary[];
  isLoading: boolean;
  login: (email: string, name?: string, ageConfirmed?: boolean) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshManagedClubs: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  managedClubs: [],
  isLoading: true,
  login: async () => false,
  logout: () => {},
  refreshUser: async () => {},
  refreshManagedClubs: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [managedClubs, setManagedClubs] = useState<ClubSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('clubhub_token');
      const stored = getStoredUser();
      if (storedToken) {
        setToken(storedToken);
      }
      if (stored) {
        setUser(stored);
      }
      setIsLoading(false);
    }
  }, []);

  const refreshManagedClubs = async () => {
    try {
      const res = await apiClient.GET('/clubs', {
        params: { query: { managed_only: true } },
      });
      if (res.data) {
        setManagedClubs(res.data as unknown as ClubSummary[]);
      }
    } catch {
      // ignore
    }
  };

  const refreshUser = async () => {
    try {
      const res = await apiClient.GET('/users/me', {});
      if (res.data) {
        setUser(res.data as unknown as User);
        localStorage.setItem('clubhub_user', JSON.stringify(res.data));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (token) {
      refreshUser();
      refreshManagedClubs();
    }
  }, [token]);

  const login = async (email: string, name?: string, ageConfirmed?: boolean): Promise<boolean> => {
    try {
      const res = await apiClient.POST('/auth/login', {
        body: { email, name: name || undefined, age_confirmed: ageConfirmed },
      });
      const data = res.data as any;
      if (data && data.token) {
        setAuthToken(data.token);
        setToken(data.token);
        setUser(data.user as unknown as User);
        localStorage.setItem('clubhub_user', JSON.stringify(data.user));
        await refreshManagedClubs();
        return true;
      }
      return false;
    } catch (err) {
      console.error('Login error:', err);
      return false;
    }
  };

  const logout = () => {
    removeAuthToken();
    setUser(null);
    setToken(null);
    setManagedClubs([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        managedClubs,
        isLoading,
        login,
        logout,
        refreshUser,
        refreshManagedClubs,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
