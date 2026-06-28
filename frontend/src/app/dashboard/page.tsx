'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import type { NoticeListItem, PaginatedResponse } from '@shared/types';
import Navbar from '@/components/Navbar';
import ProtectedRoute from '@/components/ProtectedRoute';
import { api, ApiError } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import { EmptyState, ErrorAlert, LoadingCard, SectionTitle } from '@/components/ui';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const noticesQuery = useQuery<PaginatedResponse<NoticeListItem>, ApiError>({
    queryKey: ['dashboard-recent-notices'],
    queryFn: () => api.get<PaginatedResponse<NoticeListItem>>('/api/notices?page=1&pageSize=3'),
  });

  return (
    <ProtectedRoute>
      <main className="page-shell">
        <Navbar />
        <SectionTitle
          title={`안녕하세요, ${user?.name ?? '사용자'}님`}
          subtitle="최근 알림장과 주요 화면 바로가기를 확인하세요."
          action={
            <Link href="/notices" className="btn-primary w-full md:w-auto">
              {user?.role === 'STUDENT' || user?.role === 'PARENT'
                ? '내 알림장 보기'
                : '알림장 관리로 이동'}
            </Link>
          }
        />

        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/notices" className="card block transition hover:-translate-y-0.5 hover:shadow-lg">
            <p className="text-3xl">📝</p>
            <h2 className="mt-3 text-lg font-semibold text-slate-900">알림장</h2>
            <p className="mt-1 text-sm text-slate-500">
              반별 공지와 숙제, 시험 일정을 빠르게 확인할 수 있습니다.
            </p>
          </Link>
          {(user?.role === 'ADMIN' || user?.role === 'STUDENT') && (
            <Link
              href="/counseling-records"
              className="card block transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <p className="text-3xl">💬</p>
              <h2 className="mt-3 text-lg font-semibold text-slate-900">상담기록</h2>
              <p className="mt-1 text-sm text-slate-500">
                학생 성장 흐름과 후속 조치 내역을 확인하세요.
              </p>
            </Link>
          )}
          {user?.role === 'ADMIN' && (
            <Link href="/admin" className="card block transition hover:-translate-y-0.5 hover:shadow-lg">
              <p className="text-3xl">⚙️</p>
              <h2 className="mt-3 text-lg font-semibold text-slate-900">관리자 설정</h2>
              <p className="mt-1 text-sm text-slate-500">
                사용자, 학생, 반 정보를 한 화면에서 관리할 수 있습니다.
              </p>
            </Link>
          )}
        </div>

        <section className="space-y-4">
          <SectionTitle title="최근 알림장 요약" subtitle="가장 최근 등록된 알림장 3건입니다." />
          {noticesQuery.isLoading ? (
            <LoadingCard message="최근 알림장을 불러오는 중입니다..." />
          ) : noticesQuery.isError ? (
            <ErrorAlert message={noticesQuery.error.message} />
          ) : (noticesQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState title="최근 알림장이 없습니다" description="아직 등록된 알림장이 없습니다." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              {noticesQuery.data?.items.map((notice) => (
                <Link
                  key={notice.id}
                  href={`/notices/${notice.id}`}
                  className="card block transition hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <h3 className="text-lg font-semibold text-slate-900">{notice.title}</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    {formatDate(notice.noticeDate)} · {notice.authorName}
                  </p>
                  <p className="mt-4 text-sm text-slate-600">
                    대상 {notice.targetCount}명 / 읽음 {notice.readCount}명
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </ProtectedRoute>
  );
}
