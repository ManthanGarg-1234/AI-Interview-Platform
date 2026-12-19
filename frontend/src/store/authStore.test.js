import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '@/lib/axios';
import { useAuthStore } from './authStore';

vi.hoisted(() => {
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
      clear: () => values.clear(),
    },
  });
});

vi.mock('@/lib/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('candidate auth store isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,
    });
  });

  it('clears a persisted admin session during candidate auth initialization', async () => {
    useAuthStore.setState({
      accessToken: 'admin-token',
      refreshToken: 'admin-refresh',
      isInitialized: false,
    });
    api.get.mockResolvedValue({
      data: {
        user: {
          _id: 'admin-1',
          role: 'super_admin',
          email: 'admin@example.com',
        },
      },
    });

    await useAuthStore.getState().initializeAuth();

    expect(useAuthStore.getState()).toMatchObject({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isInitialized: true,
    });
  });

  it('does not retain a non-candidate response from the candidate login endpoint', async () => {
    api.post.mockResolvedValue({
      data: {
        accessToken: 'wrong-token',
        refreshToken: 'wrong-refresh',
        user: {
          _id: 'admin-1',
          role: 'admin',
          email: 'admin@example.com',
        },
      },
    });

    const result = await useAuthStore.getState().login({
      email: 'admin@example.com',
      password: 'Password1!',
    });

    expect(result).toEqual(expect.objectContaining({
      success: false,
      message: expect.stringMatching(/admin portal/i),
    }));
    expect(useAuthStore.getState()).toMatchObject({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
    });
  });
});
