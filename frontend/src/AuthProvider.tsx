import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

export interface Profile {
  id?: string;
  user_id?: string;
  name: string;
  email?: string;
  grade: string;
  school?: string | null;
  goal?: string | null;
  weekly_hours?: number;
  tutor_style?: string;
  favorite_subjects?: string[];
  difficult_subjects?: string[];
  theme?: string;
  xp?: number;
  level?: number;
  streak?: number;
}

interface AuthCtx {
  profile: Profile | null;
  loading: boolean;
  initializing: boolean;
  signin: (email: string, password: string) => Promise<void>;
  signup: (data: any) => Promise<void>;
  signout: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<Profile>('/auth/me');
      setProfile(me);
    } catch {
      setProfile(null);
      await setToken(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      if (t) {
        await refresh();
      }
      setInitializing(false);
    })();
  }, [refresh]);

  const signin = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const r = await api.post<{ access_token: string; user: Profile }>('/auth/login', {
        email,
        password,
      });
      await setToken(r.access_token);
      setProfile(r.user);
    } finally {
      setLoading(false);
    }
  }, []);

  const signup = useCallback(async (data: any) => {
    setLoading(true);
    try {
      const r = await api.post<{ access_token: string; user: Profile }>('/auth/signup', data);
      await setToken(r.access_token);
      setProfile(r.user);
    } finally {
      setLoading(false);
    }
  }, []);

  const signout = useCallback(async () => {
    await setToken(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    const r = await api.patch<Profile>('/auth/me', patch);
    setProfile(r);
  }, []);

  return (
    <Ctx.Provider value={{ profile, loading, initializing, signin, signup, signout, refresh, updateProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be inside AuthProvider');
  return v;
}
