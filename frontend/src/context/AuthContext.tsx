import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';
import type { HealthInfo, User } from '../types';

interface AuthContextValue {
  user: User | null;
  health: HealthInfo | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Parameters<typeof api.register>[0]) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updatePreferences: (payload: Parameters<typeof api.updatePreferences>[0]) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const USER_CACHE_KEY = 'paathasetu_user_cache';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(USER_CACHE_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function init() {
      api.health().then((h) => mounted && setHealth(h)).catch(() => {});
      const token = getStoredToken();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const me = await api.me();
        if (mounted) {
          setUser(me);
          localStorage.setItem(USER_CACHE_KEY, JSON.stringify(me));
        }
      } catch {
        // Keep cached user when offline so downloaded lessons remain accessible!
        if (navigator.onLine) {
          setStoredToken(null);
          localStorage.removeItem(USER_CACHE_KEY);
          if (mounted) setUser(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredToken(res.access_token);
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: Parameters<typeof api.register>[0]) => {
    const res = await api.register(payload);
    setStoredToken(res.access_token);
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    setStoredToken(null);
    localStorage.removeItem(USER_CACHE_KEY);
    setUser(null);
  };

  const refreshUser = async () => {
    const me = await api.me();
    setUser(me);
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(me));
  };

  const updatePreferences = async (payload: Parameters<typeof api.updatePreferences>[0]) => {
    const updated = await api.updatePreferences(payload);
    setUser(updated);
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider value={{ user, health, loading, login, register, logout, refreshUser, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
