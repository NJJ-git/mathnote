import { create } from 'zustand';
import type { AuthUser } from '@shared/types';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  setAccessToken: (token: string | null) => void;
  setLoading: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isLoading: true,
  login: (token, user) => set({ accessToken: token, user, isLoading: false }),
  logout: () => set({ accessToken: null, user: null, isLoading: false }),
  setAccessToken: (token) => set({ accessToken: token }),
  setLoading: (value) => set({ isLoading: value }),
}));
