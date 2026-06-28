'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import { useAuthStore } from '@/stores/authStore';
import { LoadingCard } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const { accessToken, user, isLoading } = useAuthStore((state) => ({
    accessToken: state.accessToken,
    user: state.user,
    isLoading: state.isLoading,
  }));

  useEffect(() => {
    if (!isLoading && accessToken && user) {
      router.replace('/dashboard');
    }
  }, [accessToken, isLoading, router, user]);

  if (isLoading) {
    return (
      <main className="page-shell justify-center">
        <LoadingCard message="로그인 상태를 확인하는 중입니다..." />
      </main>
    );
  }

  return (
    <main className="page-shell justify-center">
      <LoginForm />
    </main>
  );
}
