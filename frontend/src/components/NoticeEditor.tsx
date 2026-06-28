'use client';

import { type FormEvent, type MouseEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateNoticeRequest, NoticeDetail, UpdateNoticeRequest } from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { toInputDate } from '@/lib/format';
import StudentSelector from '@/components/StudentSelector';
import { ErrorAlert, LoadingCard, LoadingSpinner } from '@/components/ui';

interface NoticeEditorProps {
  noticeId?: string;
}

const emptyForm: CreateNoticeRequest = {
  title: '',
  body: '',
  homework: '',
  materials: '',
  examDate: '',
  noticeDate: new Date().toISOString().slice(0, 10),
  targetStudentIds: [],
  targetClassIds: [],
  status: 'DRAFT',
};

export default function NoticeEditor({ noticeId }: NoticeEditorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateNoticeRequest>(emptyForm);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const detailQuery = useQuery<NoticeDetail, ApiError>({
    queryKey: ['notice-edit', noticeId],
    queryFn: () => api.get<NoticeDetail>(`/api/notices/${noticeId}`),
    enabled: Boolean(noticeId),
  });

  useEffect(() => {
    if (!detailQuery.data) return;
    setForm({
      title: detailQuery.data.title,
      body: detailQuery.data.body,
      homework: detailQuery.data.homework ?? '',
      materials: detailQuery.data.materials ?? '',
      examDate: toInputDate(detailQuery.data.examDate),
      noticeDate: toInputDate(detailQuery.data.noticeDate),
      targetStudentIds: detailQuery.data.targetStudents.map((student) => student.studentId),
      targetClassIds: detailQuery.data.targetClasses.map((classRoom) => classRoom.classRoomId),
      status: detailQuery.data.status === 'ARCHIVED' ? 'PUBLISHED' : detailQuery.data.status,
    });
  }, [detailQuery.data]);

  const mutation = useMutation<unknown, ApiError, 'DRAFT' | 'PUBLISHED'>({
    mutationFn: async (status) => {
      const payload: CreateNoticeRequest | UpdateNoticeRequest = {
        ...form,
        examDate: form.examDate || undefined,
        homework: form.homework || undefined,
        materials: form.materials || undefined,
        targetStudentIds: form.targetStudentIds?.length ? form.targetStudentIds : undefined,
        targetClassIds: form.targetClassIds?.length ? form.targetClassIds : undefined,
        status,
      };

      if (noticeId) {
        return api.patch<unknown>(`/api/notices/${noticeId}`, payload);
      }

      return api.post<unknown>('/api/notices', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notices'] });
      router.replace('/notices');
    },
  });

  const validate = () => {
    if (!form.title.trim()) return '제목을 입력해 주세요.';
    if (!form.body.trim()) return '본문을 입력해 주세요.';
    if (!form.noticeDate) return '알림장 날짜를 선택해 주세요.';
    if (!form.targetStudentIds?.length && !form.targetClassIds?.length) {
      return '대상 학생 또는 반을 하나 이상 선택해 주세요.';
    }
    return null;
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement> | MouseEvent<HTMLButtonElement>,
    status: 'DRAFT' | 'PUBLISHED',
  ) => {
    event.preventDefault();
    const message = validate();
    setErrorMessage(message);
    if (message) return;

    try {
      await mutation.mutateAsync(status);
    } catch {
      // state handled by react-query
    }
  };

  if (detailQuery.isLoading) {
    return <LoadingCard message="알림장 정보를 불러오는 중입니다..." />;
  }

  return (
    <form className="space-y-4" onSubmit={(event) => handleSubmit(event, 'PUBLISHED')}>
      <div className="card grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">제목</label>
          <input
            className="input"
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            placeholder="예: 6월 24일 수학반 수업 안내"
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">알림장 날짜</label>
          <input
            type="date"
            className="input"
            value={form.noticeDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, noticeDate: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">시험일</label>
          <input
            type="date"
            className="input"
            value={form.examDate || ''}
            onChange={(event) => setForm((current) => ({ ...current, examDate: event.target.value }))}
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">본문</label>
          <textarea
            className="textarea"
            value={form.body}
            onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
            placeholder="오늘 수업 내용과 공지사항을 입력해 주세요."
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">숙제</label>
          <textarea
            className="textarea"
            value={form.homework || ''}
            onChange={(event) =>
              setForm((current) => ({ ...current, homework: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">준비물</label>
          <textarea
            className="textarea"
            value={form.materials || ''}
            onChange={(event) =>
              setForm((current) => ({ ...current, materials: event.target.value }))
            }
          />
        </div>
      </div>

      <div className="card">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">대상 선택</h2>
        <StudentSelector
          selectedStudentIds={form.targetStudentIds ?? []}
          selectedClassIds={form.targetClassIds ?? []}
          onChange={({ studentIds, classIds }) =>
            setForm((current) => ({
              ...current,
              targetStudentIds: studentIds,
              targetClassIds: classIds,
            }))
          }
        />
      </div>

      {errorMessage ? <ErrorAlert message={errorMessage} /> : null}
      {mutation.isError ? <ErrorAlert message={mutation.error.message} /> : null}

      <div className="flex flex-col gap-3 md:flex-row">
        <button
          type="button"
          className="btn-secondary"
          disabled={mutation.isPending}
          onClick={(event) => handleSubmit(event, 'DRAFT')}
        >
          {mutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
          임시저장
        </button>
        <button type="submit" className="btn-primary" disabled={mutation.isPending}>
          {mutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
          발행
        </button>
      </div>
    </form>
  );
}
