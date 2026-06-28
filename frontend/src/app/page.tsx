'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { LoadingCard } from '@/components/ui';

export default function HomePage() {
  const router = useRouter();
  const { accessToken, user, isLoading } = useAuthStore((state) => ({
    accessToken: state.accessToken,
    user: state.user,
    isLoading: state.isLoading,
  }));

  useEffect(() => {
    if (isLoading) return;
    router.replace(accessToken && user ? '/dashboard' : '/login');
  }, [accessToken, isLoading, router, user]);

  return <LoadingCard message="MathNote 화면으로 이동하고 있습니다..." />;
}
