import { useAuthStore } from '@/stores/authStore';
import type { ApiResponse, LoginResponse } from '@shared/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let refreshPromise: Promise<string | null> | null = null;

function redirectToLogin() {
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

function getAuthHeader() {
  const token = useAuthStore.getState().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function createHeaders(headers?: HeadersInit, includeJson = true) {
  const merged = new Headers(headers);

  if (includeJson && !merged.has('Content-Type')) {
    merged.set('Content-Type', 'application/json');
  }

  const authHeader = getAuthHeader().Authorization;
  if (authHeader && !merged.has('Authorization')) {
    merged.set('Authorization', authHeader);
  }

  return merged;
}

async function parseResponse<T>(response: Response): Promise<ApiResponse<T> | null> {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    throw new ApiError('서버 응답을 해석하지 못했습니다.', response.status);
  }
}

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      const payload = await parseResponse<LoginResponse>(response);
      if (!response.ok || !payload?.success || !payload.data?.accessToken || !payload.data.user) {
        useAuthStore.getState().logout();
        redirectToLogin();
        return null;
      }

      useAuthStore.getState().login(payload.data.accessToken, payload.data.user);
      return payload.data.accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: createHeaders(init.headers, !(init.body instanceof FormData)),
  });

  if (
    response.status === 401 &&
    retry &&
    path !== '/api/auth/login' &&
    path !== '/api/auth/refresh'
  ) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return request<T>(path, init, false);
    }
  }

  const payload = await parseResponse<T>(response);

  if (!response.ok || payload?.success === false) {
    const message = payload?.error?.message ?? '요청 처리 중 오류가 발생했습니다.';
    if (response.status === 401) {
      useAuthStore.getState().logout();
      redirectToLogin();
    }
    throw new ApiError(message, response.status, payload?.error?.code);
  }

  return (payload?.data ?? undefined) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  delete: <T>(path: string) =>
    request<T>(path, {
      method: 'DELETE',
    }),
};

export async function logoutWithServer() {
  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: createHeaders(undefined, true),
    });
  } finally {
    useAuthStore.getState().logout();
    redirectToLogin();
  }
}
