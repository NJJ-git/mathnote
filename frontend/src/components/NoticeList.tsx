'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  ClassRoomSummary,
  NoticeListItem as NoticeItem,
  NoticeListQuery,
  PaginatedResponse,
} from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { formatDate, noticeStatusLabel } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import ReadReceiptBadge from '@/components/ReadReceiptBadge';
import { EmptyState, ErrorAlert, LoadingCard, SectionTitle } from '@/components/ui';

function buildQueryString(params: NoticeListQuery) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  return search.toString();
}

export default function NoticeList() {
  const user = useAuthStore((state) => state.user);
  const [filters, setFilters] = useState<NoticeListQuery>({
    page: 1,
    pageSize: 10,
    readStatus: 'all',
    classId: '',
    from: '',
    to: '',
  });

  const noticesQuery = useQuery<PaginatedResponse<NoticeItem>, ApiError>({
    queryKey: ['notices', filters],
    queryFn: () =>
      api.get<PaginatedResponse<NoticeItem>>(`/api/notices?${buildQueryString(filters)}`),
  });

  const classesQuery = useQuery<ClassRoomSummary[], ApiError>({
    queryKey: ['classrooms', 'notice-filter'],
    queryFn: () => api.get<ClassRoomSummary[]>('/api/classes'),
  });

  const canEdit = user?.role === 'ADMIN' || user?.role === 'TEACHER';
  const title = user?.role === 'STUDENT' || user?.role === 'PARENT' ? '내 알림장' : '알림장 관리';
  const items = noticesQuery.data?.items ?? [];
  const totalPages = noticesQuery.data?.totalPages ?? 1;

  const total = noticesQuery.data?.total ?? 0;
  const unread = items.filter((item) => item.isRead === false).length;
  const summary = `${total}건 중 현재 페이지 미확인 ${unread}건`;

  if (noticesQuery.isLoading) {
    return <LoadingCard message="알림장 목록을 불러오는 중입니다..." />;
  }

  return (
    <div className="space-y-4">
      <SectionTitle
        title={title}
        subtitle={summary}
        action={
          canEdit ? (
            <Link href="/notices/new" className="btn-primary w-full md:w-auto">
              새 알림장 작성
            </Link>
          ) : undefined
        }
      />

      <div className="card grid gap-3 md:grid-cols-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">시작일</label>
          <input
            type="date"
            className="input"
            value={String(filters.from ?? '')}
            onChange={(event) =>
              setFilters((current) => ({ ...current, page: 1, from: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">종료일</label>
          <input
            type="date"
            className="input"
            value={String(filters.to ?? '')}
            onChange={(event) =>
              setFilters((current) => ({ ...current, page: 1, to: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">반</label>
          <select
            className="input"
            value={String(filters.classId ?? '')}
            onChange={(event) =>
              setFilters((current) => ({ ...current, page: 1, classId: event.target.value }))
            }
          >
            <option value="">전체 반</option>
            {(classesQuery.data ?? []).map((classRoom) => (
              <option key={classRoom.id} value={classRoom.id}>
                {classRoom.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">읽음 상태</label>
          <select
            className="input"
            value={String(filters.readStatus ?? 'all')}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                page: 1,
                readStatus: event.target.value as NoticeListQuery['readStatus'],
              }))
            }
          >
            <option value="all">전체</option>
            <option value="read">읽음</option>
            <option value="unread">미확인</option>
          </select>
        </div>
      </div>

      {noticesQuery.isError ? <ErrorAlert message={noticesQuery.error.message} /> : null}

      {items.length === 0 ? (
        <EmptyState
          title="등록된 알림장이 없습니다"
          description="검색 조건을 변경하거나 새 알림장을 작성해 보세요."
        />
      ) : (
        <div className="space-y-3">
          {items.map((notice) => (
            <Link
              key={notice.id}
              href={`/notices/${notice.id}`}
              className="card block space-y-3 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">{notice.title}</h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {noticeStatusLabel(notice.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDate(notice.noticeDate)} · 작성자 {notice.authorName}
                  </p>
                </div>
                <ReadReceiptBadge isRead={notice.isRead} />
              </div>
              <div className="grid gap-2 text-sm text-slate-600 md:grid-cols-3">
                <p>대상 인원 {notice.targetCount}명</p>
                <p>읽음 {notice.readCount}명</p>
                <p>작성일 {formatDate(notice.createdAt)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 md:flex-row">
        <p className="text-sm text-slate-500">
          페이지 {filters.page} / {totalPages}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary"
            disabled={(filters.page ?? 1) <= 1}
            onClick={() =>
              setFilters((current) => ({ ...current, page: Math.max(1, (current.page ?? 1) - 1) }))
            }
          >
            이전
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={(filters.page ?? 1) >= totalPages}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                page: Math.min(totalPages, (current.page ?? 1) + 1),
              }))
            }
          >
            다음
          </button>
        </div>
      </div>
    </div>
  );
}
