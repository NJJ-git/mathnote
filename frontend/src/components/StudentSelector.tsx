'use client';

import { useQuery } from '@tanstack/react-query';
import type { ClassRoomSummary, StudentSummary } from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { ErrorAlert, LoadingSpinner } from '@/components/ui';

interface StudentSelectorProps {
  selectedStudentIds: string[];
  selectedClassIds: string[];
  onChange: (next: { studentIds: string[]; classIds: string[] }) => void;
}

function ToggleList({
  title,
  items,
  selectedIds,
  onToggle,
}: {
  title: string;
  items: { id: string; label: string; subLabel?: string | null }[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div>
        <h3 className="font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">복수 선택이 가능합니다.</p>
      </div>
      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">선택 가능한 항목이 없습니다.</p>
        ) : (
          items.map((item) => {
            const checked = selectedIds.includes(item.id);
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <span className="font-medium text-slate-800">{item.label}</span>
                  {item.subLabel ? (
                    <span className="block text-xs text-slate-500">{item.subLabel}</span>
                  ) : null}
                </span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function StudentSelector({
  selectedStudentIds,
  selectedClassIds,
  onChange,
}: StudentSelectorProps) {
  const studentsQuery = useQuery<StudentSummary[], ApiError>({
    queryKey: ['students', 'selector'],
    queryFn: () => api.get<StudentSummary[]>('/api/students'),
  });

  const classesQuery = useQuery<ClassRoomSummary[], ApiError>({
    queryKey: ['classrooms', 'selector'],
    queryFn: () => api.get<ClassRoomSummary[]>('/api/classes'),
  });

  const error = studentsQuery.error?.message ?? classesQuery.error?.message;

  const toggle = (target: 'studentIds' | 'classIds', id: string) => {
    const source = target === 'studentIds' ? selectedStudentIds : selectedClassIds;
    const next = source.includes(id) ? source.filter((value) => value !== id) : [...source, id];

    onChange({
      studentIds: target === 'studentIds' ? next : selectedStudentIds,
      classIds: target === 'classIds' ? next : selectedClassIds,
    });
  };

  if (studentsQuery.isLoading || classesQuery.isLoading) {
    return (
      <div className="card flex items-center gap-3 text-sm text-slate-500">
        <LoadingSpinner className="h-5 w-5 border-2 text-primary" />
        학생/반 정보를 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorAlert message={error} /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <ToggleList
          title="대상 학생"
          items={(studentsQuery.data ?? []).map((student) => ({
            id: student.id,
            label: student.name,
            subLabel: `${student.grade}${student.schoolName ? ` · ${student.schoolName}` : ''}`,
          }))}
          selectedIds={selectedStudentIds}
          onToggle={(id) => toggle('studentIds', id)}
        />
        <ToggleList
          title="대상 반"
          items={(classesQuery.data ?? []).map((classRoom) => ({
            id: classRoom.id,
            label: classRoom.name,
            subLabel: classRoom.scheduleText ?? '시간표 정보 없음',
          }))}
          selectedIds={selectedClassIds}
          onToggle={(id) => toggle('classIds', id)}
        />
      </div>
    </div>
  );
}
