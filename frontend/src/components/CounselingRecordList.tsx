'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  CounselingRecordListItem,
  CounselingRecordListQuery,
  CounselingType,
  PaginatedResponse,
} from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { counselingTypeLabel, formatDate } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import CounselingSummaryCard from '@/components/CounselingSummaryCard';
import { EmptyState, ErrorAlert, LoadingCard, SectionTitle } from '@/components/ui';

function buildQueryString(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  return search.toString();
}

const typeOptions: Array<{ value: '' | CounselingType; label: string }> = [
  { value: '', label: '전체 유형' },
  { value: 'ACADEMIC', label: counselingTypeLabel('ACADEMIC') },
  { value: 'SCORE', label: counselingTypeLabel('SCORE') },
  { value: 'ATTITUDE', label: counselingTypeLabel('ATTITUDE') },
  { value: 'PARENT_MEETING', label: counselingTypeLabel('PARENT_MEETING') },
  { value: 'GENERAL', label: counselingTypeLabel('GENERAL') },
];

type CounselingFilters = Omit<CounselingRecordListQuery, 'type'> & {
  type?: CounselingType | '';
};

export default function CounselingRecordList() {
  const user = useAuthStore((state) => state.user);
  const [filters, setFilters] = useState<CounselingFilters>({
    page: 1,
    pageSize: 10,
    from: '',
    to: '',
    type: '',
  });

  const summaryFilters: CounselingRecordListQuery = {
    ...filters,
    type: filters.type || undefined,
  };

  const recordsQuery = useQuery<PaginatedResponse<CounselingRecordListItem>, ApiError>({
    queryKey: ['counseling-records', filters],
    queryFn: () =>
      api.get<PaginatedResponse<CounselingRecordListItem>>(
        `/api/counseling-records?${buildQueryString(filters)}`,
      ),
  });

  if (recordsQuery.isLoading) {
    return <LoadingCard message="상담기록 목록을 불러오는 중입니다..." />;
  }

  const items = recordsQuery.data?.items ?? [];
  const totalPages = recordsQuery.data?.totalPages ?? 1;

  return (
    <div className="space-y-4">
      <SectionTitle
        title="상담기록"
        subtitle="학생 성장 흐름과 후속 조치를 한눈에 확인하세요."
        action={
          user?.role === 'ADMIN' ? (
            <Link href="/counseling-records/new" className="btn-primary w-full md:w-auto">
              상담기록 작성
            </Link>
          ) : undefined
        }
      />

      <CounselingSummaryCard filters={summaryFilters} />

      <div className="card grid gap-3 md:grid-cols-3">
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
          <label className="mb-2 block text-sm font-medium text-slate-700">유형</label>
          <select
            className="input"
            value={String(filters.type ?? '')}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                page: 1,
                type: event.target.value as '' | CounselingType,
              }))
            }
          >
            {typeOptions.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {recordsQuery.isError ? <ErrorAlert message={recordsQuery.error.message} /> : null}

      {items.length === 0 ? (
        <EmptyState
          title="상담기록이 없습니다"
          description="조회 조건에 맞는 상담기록이 아직 등록되지 않았습니다."
        />
      ) : (
        <div className="space-y-3">
          {items.map((record) => (
            <Link
              key={record.id}
              href={`/counseling-records/${record.id}`}
              className="card block space-y-3 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">{record.title}</h2>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                      {counselingTypeLabel(record.type)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {record.studentName} · {formatDate(record.counselingDate)}
                  </p>
                </div>
              </div>
              <p className="text-sm leading-6 text-slate-600">{record.shortPreview}</p>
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
