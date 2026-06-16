// Глобальное состояние аутентификации на Zustand.
// Хранит текущего пользователя и флаг загрузки. Сам access-токен живёт в lib/api.ts.

import { create } from 'zustand';
import type { User } from '@/types';
import { api, setAccessToken } from '@/lib/api';

interface AuthState {
  user: User | null;
  loading: boolean;
  // bootstrap: при старте приложения пробуем поднять сессию через refresh + /me
  bootstrap: () => Promise<void>;
  // establishSession: после login/register — сохранить токен и подтянуть профиль
  establishSession: (accessToken: string) => Promise<User>;
  login: (accessToken: string, user: User) => void;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,

  bootstrap: async () => {
    try {
      const { data } = await api.post('/auth/refresh', {});
      setAccessToken(data.accessToken);
      const me = await api.get('/auth/me');
      set({ user: me.data, loading: false });
    } catch {
      setAccessToken(null);
      set({ user: null, loading: false });
    }
  },

  establishSession: async (accessToken) => {
    setAccessToken(accessToken);
    const me = await api.get<User>('/auth/me');
    set({ user: me.data });
    return me.data;
  },

  login: (accessToken, user) => {
    setAccessToken(accessToken);
    set({ user });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // игнорируем сетевые ошибки при выходе
    }
    setAccessToken(null);
    set({ user: null });
  },

  setUser: (user) => set({ user }),
}));

export const hasRole = (user: User | null, ...roles: string[]) =>
  !!user && user.roles.some((r) => roles.includes(r));
