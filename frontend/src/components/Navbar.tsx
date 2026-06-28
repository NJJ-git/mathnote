'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { UserRole } from '@shared/types';
import { logoutWithServer } from '@/lib/api';
import { roleLabel } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import { LoadingSpinner } from '@/components/ui';

interface MenuItem {
  href: string;
  label: string;
  roles: UserRole[];
}

const menuItems: MenuItem[] = [
  { href: '/dashboard', label: '대시보드', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { href: '/notices', label: '알림장', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { href: '/counseling-records', label: '상담기록', roles: ['ADMIN', 'STUDENT'] },
  { href: '/admin', label: '관리', roles: ['ADMIN'] },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const user = useAuthStore((state) => state.user);

  const visibleItems = useMemo(
    () => menuItems.filter((item) => (user ? item.roles.includes(user.role) : false)),
    [user],
  );

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logoutWithServer();
    router.replace('/login');
  };

  return (
    <header className="rounded-3xl bg-slate-900 text-white shadow-card">
      <div className="flex items-center justify-between px-4 py-4 md:px-6">
        <Link href="/dashboard" className="flex items-center gap-2 text-lg font-bold">
          <span className="rounded-xl bg-primary px-2 py-1 text-sm">📘</span>
          MathNote
        </Link>
        <button
          type="button"
          className="btn-secondary md:hidden"
          onClick={() => setOpen((value) => !value)}
        >
          ☰
        </button>
        <nav className="hidden items-center gap-2 md:flex">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                pathname.startsWith(item.href)
                  ? 'bg-white/15 text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <div className="text-right text-sm">
            <p className="font-semibold text-white">{user?.name ?? '사용자'}</p>
            <p className="text-slate-300">{roleLabel(user?.role)}</p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
            로그아웃
          </button>
        </div>
      </div>
      {open ? (
        <div className="space-y-3 border-t border-white/10 px-4 py-4 md:hidden">
          <div className="rounded-2xl bg-white/10 px-3 py-3 text-sm">
            <p className="font-semibold">{user?.name ?? '사용자'}</p>
            <p className="text-slate-300">{roleLabel(user?.role)}</p>
          </div>
          <div className="grid gap-2">
            {visibleItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-4 py-3 text-sm font-medium ${
                  pathname.startsWith(item.href)
                    ? 'bg-white/15 text-white'
                    : 'bg-white/5 text-slate-200'
                }`}
                onClick={() => setOpen(false)}
              >
                {(user?.role === 'STUDENT' || user?.role === 'PARENT') && item.href === '/notices'
                  ? '내 알림장'
                  : item.label}
              </Link>
            ))}
          </div>
          <button
            type="button"
            className="btn-secondary w-full"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
            로그아웃
          </button>
        </div>
      ) : null}
      {/* 메뉴 숨김은 UX 편의를 위한 처리이며, 실제 접근 제어는 백엔드에서 반드시 검증해야 합니다. */}
    </header>
  );
}
