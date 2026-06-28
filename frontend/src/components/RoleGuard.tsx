'use client';

import Link from 'next/link';
import type { PropsWithChildren } from 'react';
import type { UserRole } from '@shared/types';
import { useRequireRole } from '@/lib/auth';
import { LoadingCard } from '@/components/ui';

interface RoleGuardProps extends PropsWithChildren {
  allowedRoles: UserRole[];
}

export default function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { isLoading, isAuthenticated, isForbidden } = useRequireRole(allowedRoles);

  if (isLoading || !isAuthenticated) {
    return <LoadingCard message="권한을 확인하고 있습니다..." />;
  }

  if (isForbidden) {
    return (
      <div className="card flex min-h-[320px] flex-col items-center justify-center gap-4 text-center">
        <p className="text-5xl">⛔</p>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">403 접근 권한이 없습니다</h2>
          <p className="mt-2 text-sm text-slate-500">
            이 화면의 메뉴 노출 제어는 UX 편의를 위한 것이며, 실제 권한 검사는 백엔드가 최종
            처리합니다.
          </p>
        </div>
        <Link href="/dashboard" className="btn-primary">
          대시보드로 이동
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
