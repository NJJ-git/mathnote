'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type FormEvent, useMemo, useState } from 'react';
import type { LoginRequest, LoginResponse } from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { ErrorAlert, LoadingSpinner } from '@/components/ui';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const [form, setForm] = useState<LoginRequest>({ email: '', password: '' });
  const [touched, setTouched] = useState(false);

  const validation = useMemo(() => {
    if (!touched) return null;
    if (!emailPattern.test(form.email)) {
      return '올바른 이메일 형식을 입력해 주세요.';
    }
    if (form.password.length < 8) {
      return '비밀번호는 최소 8자 이상이어야 합니다.';
    }
    return null;
  }, [form.email, form.password, touched]);

  const mutation = useMutation<LoginResponse, ApiError, LoginRequest>({
    mutationFn: (payload) => api.post<LoginResponse>('/api/auth/login', payload),
    onSuccess: (data) => {
      login(data.accessToken, data.user);
      router.replace('/dashboard');
    },
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);

    if (!emailPattern.test(form.email) || form.password.length < 8) {
      return;
    }

    try {
      await mutation.mutateAsync(form);
    } catch {
      // state handled by react-query
    }
  };

  return (
    <div className="card mx-auto w-full max-w-md space-y-6 p-6 md:p-8">
      <div className="text-center">
        <p className="text-4xl">📘</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">MathNote 로그인</h1>
        <p className="mt-2 text-sm text-slate-500">
          수학학원 알림장과 상담기록을 안전하게 확인하세요.
        </p>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">
            이메일
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="teacher@mathnote.kr"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">
            비밀번호
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="input"
            placeholder="비밀번호를 입력해 주세요"
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({ ...current, password: event.target.value }))
            }
          />
        </div>

        {validation ? <ErrorAlert message={validation} /> : null}
        {mutation.isError ? (
          <ErrorAlert
            message={mutation.error.message || '이메일 또는 비밀번호가 올바르지 않습니다'}
          />
        ) : null}

        <button type="submit" className="btn-primary w-full" disabled={mutation.isPending}>
          {mutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
          로그인
        </button>
      </form>
    </div>
  );
}
