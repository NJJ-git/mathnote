'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { UserRole } from '@shared/types';
import { useAuthStore } from '@/stores/authStore';

export function useRequireAuth() {
  const router = useRouter();
  const { accessToken, user, isLoading } = useAuthStore((state) => ({
    accessToken: state.accessToken,
    user: state.user,
    isLoading: state.isLoading,
  }));

  useEffect(() => {
    if (!isLoading && (!accessToken || !user)) {
      router.replace('/login');
    }
  }, [accessToken, isLoading, router, user]);

  return {
    accessToken,
    isLoading,
    isAuthenticated: Boolean(accessToken && user),
    user,
  };
}

export function useRequireRole(roles: UserRole[]) {
  const auth = useRequireAuth();

  const hasRole = useMemo(
    () => Boolean(auth.user && roles.includes(auth.user.role)),
    [auth.user, roles],
  );

  return {
    ...auth,
    hasRole,
    isForbidden: !auth.isLoading && auth.isAuthenticated && !hasRole,
  };
}
