'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CounselingRecordDetail,
  CounselingType,
  CreateCounselingRecordRequest,
  StudentSummary,
  UpdateCounselingRecordRequest,
} from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { counselingTypeLabel, toInputDate } from '@/lib/format';
import { ErrorAlert, LoadingCard, LoadingSpinner } from '@/components/ui';

const typeOptions: CounselingType[] = ['ACADEMIC', 'SCORE', 'ATTITUDE', 'PARENT_MEETING', 'GENERAL'];

const emptyForm: CreateCounselingRecordRequest = {
  studentId: '',
  counselingDate: new Date().toISOString().slice(0, 10),
  type: 'GENERAL',
  title: '',
  content: '',
  scoreSummary: '',
  strengths: '',
  weaknesses: '',
  actionItems: '',
};

export default function CounselingRecordEditor({ recordId }: { recordId?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateCounselingRecordRequest>(emptyForm);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const studentsQuery = useQuery<StudentSummary[], ApiError>({
    queryKey: ['students', 'counseling-editor'],
    queryFn: () => api.get<StudentSummary[]>('/api/students'),
  });

  const recordQuery = useQuery<CounselingRecordDetail, ApiError>({
    queryKey: ['counseling-record-edit', recordId],
    queryFn: () => api.get<CounselingRecordDetail>(`/api/counseling-records/${recordId}`),
    enabled: Boolean(recordId),
  });

  useEffect(() => {
    if (!recordQuery.data) return;
    setForm({
      studentId: recordQuery.data.studentId,
      counselingDate: toInputDate(recordQuery.data.counselingDate),
      type: recordQuery.data.type,
      title: recordQuery.data.title,
      content: recordQuery.data.content,
      scoreSummary: recordQuery.data.scoreSummary ?? '',
      strengths: recordQuery.data.strengths ?? '',
      weaknesses: recordQuery.data.weaknesses ?? '',
      actionItems: recordQuery.data.actionItems ?? '',
    });
  }, [recordQuery.data]);

  const mutation = useMutation<unknown, ApiError>({
    mutationFn: () => {
      const payload: CreateCounselingRecordRequest | UpdateCounselingRecordRequest = {
        ...form,
        scoreSummary: form.scoreSummary || undefined,
        strengths: form.strengths || undefined,
        weaknesses: form.weaknesses || undefined,
        actionItems: form.actionItems || undefined,
      };

      if (recordId) {
        return api.patch<unknown>(`/api/counseling-records/${recordId}`, payload);
      }

      return api.post<unknown>('/api/counseling-records', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['counseling-records'] });
      router.replace('/counseling-records');
    },
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.studentId) {
      setErrorMessage('학생을 선택해 주세요.');
      return;
    }
    if (!form.title.trim() || !form.content.trim()) {
      setErrorMessage('제목과 상담 내용은 필수입니다.');
      return;
    }
    setErrorMessage(null);
    try {
      await mutation.mutateAsync();
    } catch {
      // state handled by react-query
    }
  };

  if (studentsQuery.isLoading || recordQuery.isLoading) {
    return <LoadingCard message="상담기록 편집 화면을 준비하는 중입니다..." />;
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="card grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">학생</label>
          <select
            className="input"
            value={form.studentId}
            onChange={(event) => setForm((current) => ({ ...current, studentId: event.target.value }))}
          >
            <option value="">학생 선택</option>
            {(studentsQuery.data ?? []).map((student) => (
              <option key={student.id} value={student.id}>
                {student.name} ({student.grade})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">상담일</label>
          <input
            type="date"
            className="input"
            value={form.counselingDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, counselingDate: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">상담 유형</label>
          <select
            className="input"
            value={form.type}
            onChange={(event) =>
              setForm((current) => ({ ...current, type: event.target.value as CounselingType }))
            }
          >
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {counselingTypeLabel(type)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">제목</label>
          <input
            className="input"
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">상담 내용</label>
          <textarea
            className="textarea"
            value={form.content}
            onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">성적 요약</label>
          <textarea
            className="textarea"
            value={form.scoreSummary || ''}
            onChange={(event) =>
              setForm((current) => ({ ...current, scoreSummary: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">강점</label>
          <textarea
            className="textarea"
            value={form.strengths || ''}
            onChange={(event) =>
              setForm((current) => ({ ...current, strengths: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">보완점</label>
          <textarea
            className="textarea"
            value={form.weaknesses || ''}
            onChange={(event) =>
              setForm((current) => ({ ...current, weaknesses: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">후속 조치</label>
          <textarea
            className="textarea"
            value={form.actionItems || ''}
            onChange={(event) =>
              setForm((current) => ({ ...current, actionItems: event.target.value }))
            }
          />
        </div>
      </div>

      {errorMessage ? <ErrorAlert message={errorMessage} /> : null}
      {mutation.isError ? <ErrorAlert message={mutation.error.message} /> : null}

      <button type="submit" className="btn-primary" disabled={mutation.isPending}>
        {mutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
        저장
      </button>
    </form>
  );
}
