'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NoticeDetail as NoticeDetailType, ReadReceiptItem } from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatDateTime, noticeStatusLabel } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import ReadReceiptBadge from '@/components/ReadReceiptBadge';
import { EmptyState, ErrorAlert, LoadingCard } from '@/components/ui';

export default function NoticeDetail({ noticeId }: { noticeId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const noticeQuery = useQuery<NoticeDetailType, ApiError>({
    queryKey: ['notice', noticeId],
    queryFn: () => api.get<NoticeDetailType>(`/api/notices/${noticeId}`),
  });

  const readReceiptsQuery = useQuery<ReadReceiptItem[], ApiError>({
    queryKey: ['notice-read-receipts', noticeId],
    queryFn: () => api.get<ReadReceiptItem[]>(`/api/notices/${noticeId}/read-receipts`),
    enabled: user?.role === 'ADMIN' || user?.role === 'TEACHER',
  });

  const deleteMutation = useMutation<void, ApiError>({
    mutationFn: () => api.delete<void>(`/api/notices/${noticeId}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notices'] });
      router.replace('/notices');
    },
  });

  if (noticeQuery.isLoading) {
    return <LoadingCard message="알림장 상세를 불러오는 중입니다..." />;
  }

  if (noticeQuery.isError || !noticeQuery.data) {
    return <ErrorAlert message={noticeQuery.error?.message ?? '알림장을 찾을 수 없습니다.'} />;
  }

  const notice = noticeQuery.data;
  const canEdit =
    user?.role === 'ADMIN' || (user?.role === 'TEACHER' && user.id === notice.authorUserId);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{notice.title}</h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {noticeStatusLabel(notice.status)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {formatDate(notice.noticeDate)} · 작성자 {notice.authorName}
            </p>
          </div>
          <ReadReceiptBadge isRead={Boolean(notice.readAt)} readAt={notice.readAt} />
        </div>

        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600 md:grid-cols-2">
          <p>작성일 {formatDateTime(notice.createdAt)}</p>
          <p>수정일 {formatDateTime(notice.updatedAt)}</p>
          <p>시험일 {formatDate(notice.examDate)}</p>
          <p>읽음 확인 시각 {formatDateTime(notice.readAt)}</p>
        </div>

        <div className="space-y-4 text-sm leading-7 text-slate-700">
          <section>
            <h2 className="mb-2 font-semibold text-slate-900">본문</h2>
            <p className="whitespace-pre-wrap">{notice.body}</p>
          </section>
          <section>
            <h2 className="mb-2 font-semibold text-slate-900">숙제</h2>
            <p className="whitespace-pre-wrap">{notice.homework || '등록된 숙제가 없습니다.'}</p>
          </section>
          <section>
            <h2 className="mb-2 font-semibold text-slate-900">준비물</h2>
            <p className="whitespace-pre-wrap">{notice.materials || '등록된 준비물이 없습니다.'}</p>
          </section>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-4">
            <h2 className="mb-3 font-semibold text-slate-900">대상 학생</h2>
            {notice.targetStudents.length === 0 ? (
              <p className="text-sm text-slate-500">직접 지정된 학생이 없습니다.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {notice.targetStudents.map((student) => (
                  <span
                    key={student.studentId}
                    className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                  >
                    {student.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 p-4">
            <h2 className="mb-3 font-semibold text-slate-900">대상 반</h2>
            {notice.targetClasses.length === 0 ? (
              <p className="text-sm text-slate-500">지정된 반이 없습니다.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {notice.targetClasses.map((classRoom) => (
                  <span
                    key={classRoom.classRoomId}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    {classRoom.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row">
          <Link href="/notices" className="btn-secondary">
            목록으로 돌아가기
          </Link>
          {canEdit ? (
            <>
              <Link href={`/notices/${noticeId}/edit`} className="btn-primary">
                수정
              </Link>
              <button
                type="button"
                className="btn-danger"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (window.confirm('이 알림장을 삭제할까요?')) {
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

      {(user?.role === 'ADMIN' || user?.role === 'TEACHER') && (
        <div className="card space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">읽음 현황</h2>
            <p className="mt-1 text-sm text-slate-500">
              학생/학부모별 확인 시각을 확인할 수 있습니다.
            </p>
          </div>
          {readReceiptsQuery.isLoading ? (
            <LoadingCard message="읽음 현황을 불러오는 중입니다..." />
          ) : readReceiptsQuery.isError ? (
            <ErrorAlert message={readReceiptsQuery.error.message} />
          ) : (readReceiptsQuery.data ?? []).length === 0 ? (
            <EmptyState title="읽음 현황이 없습니다" description="아직 확인 기록이 등록되지 않았습니다." />
          ) : (
            <div className="space-y-3">
              {(readReceiptsQuery.data ?? []).map((receipt) => (
                <div key={receipt.studentId} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{receipt.studentName}</p>
                      <p className="text-sm text-slate-500">
                        학생 확인 {formatDateTime(receipt.studentReadAt)} · 학부모 확인{' '}
                        {formatDateTime(receipt.parentReadAt)}
                      </p>
                    </div>
                    <ReadReceiptBadge
                      isRead={receipt.isRead}
                      readAt={receipt.parentReadAt ?? receipt.studentReadAt ?? null}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
