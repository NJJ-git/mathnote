'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CounselingRecordDetail as CounselingRecordDetailType } from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { counselingTypeLabel, formatDate, formatDateTime } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import { ErrorAlert, LoadingCard } from '@/components/ui';

function DetailSection({ title, value }: { title: string; value?: string | null }) {
  return (
    <section className="rounded-2xl border border-slate-200 p-4">
      <h2 className="mb-2 font-semibold text-slate-900">{title}</h2>
      <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
        {value || '등록된 내용이 없습니다.'}
      </p>
    </section>
  );
}

export default function CounselingRecordDetail({ recordId }: { recordId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const recordQuery = useQuery<CounselingRecordDetailType, ApiError>({
    queryKey: ['counseling-record', recordId],
    queryFn: () => api.get<CounselingRecordDetailType>(`/api/counseling-records/${recordId}`),
  });

  const deleteMutation = useMutation<void, ApiError>({
    mutationFn: () => api.delete<void>(`/api/counseling-records/${recordId}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['counseling-records'] });
      router.replace('/counseling-records');
    },
  });

  if (recordQuery.isLoading) {
    return <LoadingCard message="상담기록을 불러오는 중입니다..." />;
  }

  if (recordQuery.isError || !recordQuery.data) {
    return <ErrorAlert message={recordQuery.error?.message ?? '상담기록을 찾을 수 없습니다.'} />;
  }

  const record = recordQuery.data;
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{record.title}</h1>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                {counselingTypeLabel(record.type)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {record.studentName} · 상담일 {formatDate(record.counselingDate)} · 작성자{' '}
              {record.authorName}
            </p>
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600 md:grid-cols-2">
          <p>생성일 {formatDateTime(record.createdAt)}</p>
          <p>수정일 {formatDateTime(record.updatedAt)}</p>
        </div>

        <DetailSection title="상담 내용" value={record.content} />
        <div className="grid gap-4 md:grid-cols-2">
          <DetailSection title="성적 요약" value={record.scoreSummary} />
          <DetailSection title="강점" value={record.strengths} />
          <DetailSection title="보완점" value={record.weaknesses} />
          <DetailSection title="후속 조치" value={record.actionItems} />
        </div>

        <div className="flex flex-col gap-3 md:flex-row">
          <Link href="/counseling-records" className="btn-secondary">
            목록으로 돌아가기
          </Link>
          {isAdmin ? (
            <>
              <Link href={`/counseling-records/${recordId}/edit`} className="btn-primary">
                수정
              </Link>
              <button
                type="button"
                className="btn-danger"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (window.confirm('이 상담기록을 삭제할까요?')) {
                    deleteMutation.mutate();
                  }
                }}
              >
                삭제
              </button>
            </>
          ) : null}
        </div>
        {deleteMutation.isError ? <ErrorAlert message={deleteMutation.error.message} /> : null}
      </div>
    </div>
  );
}
