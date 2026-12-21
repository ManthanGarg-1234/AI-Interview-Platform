import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';
import api from '@/lib/axios';

export interface CandidateUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string | null;
  [key: string]: unknown;
}

interface AuthResult {
  success: boolean;
  message?: string;
}

interface AuthStore {
  user: CandidateUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  setAccessToken: (token: string | null) => void;
  setTokens: (tokens: { accessToken?: string | null; refreshToken?: string | null }) => void;
  completeLogin: (result: { user: CandidateUser }) => void;
  initializeAuth: () => Promise<void>;
  login: (credentials: { email: string; password: string }) => Promise<AuthResult>;
  register: (credentials: { name: string; email: string; password: string }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateUser: (updatedUser: Partial<CandidateUser>) => void;
}

interface AuthResponse {
  user?: CandidateUser;
}

const errorMessage = (error: unknown, fallback: string): string =>
  axios.isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message || fallback
    : fallback;

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,

      // ── Actions ──────────────────────────────────────────
      setAccessToken: (token) => set({ accessToken: token }),

      setTokens: ({ accessToken, refreshToken }) =>
        set((state) => ({
          accessToken: accessToken ?? state.accessToken,
          refreshToken: refreshToken ?? state.refreshToken,
        })),

      completeLogin: ({ user }) => set({
        user,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
      }),

      initializeAuth: async () => {
        const { isInitialized } = get();
        if (isInitialized) return;
        try {
          const { data } = await api.get<AuthResponse>('/auth/me');
          if (data?.user?.role === 'candidate') {
            set({
              user: data.user,
              isAuthenticated: true,
              isInitialized: true,
            });
          } else {
            set({
              user: null,
              accessToken: null,
              refreshToken: null,
              isAuthenticated: false,
              isInitialized: true,
            });
          }
        } catch {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
            isInitialized: true,
          });
        }
      },

      login: async ({ email, password }) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
          if (data?.user?.role !== 'candidate') {
            set({
              user: null,
              accessToken: null,
              refreshToken: null,
              isAuthenticated: false,
              isLoading: false,
              isInitialized: true,
            });
            return { success: false, message: 'This account belongs to the admin portal. Please use admin login.' };
          }
          set({
            user: data.user,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
          });
          return { success: true };
        } catch (err) {
          set({ isLoading: false });
          return { success: false, message: errorMessage(err, 'Login failed') };
        }
      },

      register: async ({ name, email, password }) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post<AuthResponse>('/auth/register', { name, email, password });
          set({
            user: data.user,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
          });
          return { success: true };
        } catch (err) {
          set({ isLoading: false });
          return { success: false, message: errorMessage(err, 'Registration failed') };
        }
      },

      logout: async () => {
        try {
          await api.post('/auth/logout');
        } catch {
          // Local logout always proceeds even if the server request fails.
        }
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isInitialized: true,
        });
      },

      updateUser: (updatedUser) => {
        const user = get().user;
        if (user) set({ user: { ...user, ...updatedUser } });
      },
    }),
    {
      name: 'ai-interview-auth',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

if (typeof window !== 'undefined') {
  window.addEventListener('auth:logout', () => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isInitialized: true,
    });
  });
}
