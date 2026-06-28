'use client';

import type { PropsWithChildren } from 'react';
import { useRequireAuth } from '@/lib/auth';
import { LoadingCard } from '@/components/ui';

export default function ProtectedRoute({ children }: PropsWithChildren) {
  const { isLoading, isAuthenticated } = useRequireAuth();

  if (isLoading || !isAuthenticated) {
    return <LoadingCard message="인증 정보를 확인하고 있습니다..." />;
  }

  return <>{children}</>;
}
