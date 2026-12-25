/**
 * lib/axios.js
 *
 * Configured Axios instance:
 *  - Base URL from env
 *  - Request interceptor: attaches Bearer token
 *  - Response interceptor: auto-refresh on 401 with request queue
 *
 * NOTE: reads token from localStorage directly (not context) to avoid
 * circular dependency between this module and AuthContext.
 */

import axios from 'axios';

interface FailedRequest {
  resolve: (token: string | null) => void;
  reject: (error: unknown) => void;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30_000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Request Interceptor ──────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    if (config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
      const csrfMatch = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('candidate_csrf_token='));
      if (csrfMatch) {
        config.headers['X-CSRF-Token'] = decodeURIComponent(csrfMatch.slice('candidate_csrf_token='.length));
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response Interceptor: silent token refresh ───────────────────
let isRefreshing = false;
let failedQueue: FailedRequest[] = [];

const processQueue = (error: unknown | null, token: string | null = null) => {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    // Only retry once on 401
    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    // Queue concurrent requests while refresh is in progress
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const csrfMatch = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('candidate_csrf_token='));
      const { data } = await axios.post<{ accessToken: string }>(
        `${import.meta.env.VITE_API_URL || '/api'}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: csrfMatch
            ? { 'X-CSRF-Token': decodeURIComponent(csrfMatch.slice('candidate_csrf_token='.length)) }
            : {},
        },
      );

      const newToken = data.accessToken;

      processQueue(null, newToken);
      return api(originalRequest);

    } catch (refreshError) {
      processQueue(refreshError, null);
      window.dispatchEvent(new Event('auth:logout'));
      return Promise.reject(refreshError);

    } finally {
      isRefreshing = false;
    }
  }
);

export default api;
