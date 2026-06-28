import type { CounselingType, NoticeStatus, UserRole } from '@shared/types';

const roleLabels: Record<UserRole, string> = {
  ADMIN: '관리자',
  TEACHER: '강사',
  STUDENT: '학생',
  PARENT: '학부모',
};

const noticeStatusLabels: Record<NoticeStatus, string> = {
  DRAFT: '임시저장',
  PUBLISHED: '발행',
  ARCHIVED: '보관',
};

const counselingTypeLabels: Record<CounselingType, string> = {
  ACADEMIC: '학업',
  SCORE: '성적',
  ATTITUDE: '태도',
  PARENT_MEETING: '학부모 상담',
  GENERAL: '일반',
};

function formatKorean(value: string, withTime = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const base = `${year}년 ${month}월 ${day}일`;

  if (!withTime) {
    return base;
  }

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${base} ${hours}:${minutes}`;
}

export function formatDate(value?: string | null) {
  return value ? formatKorean(value) : '-';
}

export function formatDateTime(value?: string | null) {
  return value ? formatKorean(value, true) : '-';
}

export function toInputDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function roleLabel(role?: UserRole | null) {
  return role ? roleLabels[role] : '-';
}

export function noticeStatusLabel(status: NoticeStatus) {
  return noticeStatusLabels[status];
}

export function counselingTypeLabel(type: CounselingType) {
  return counselingTypeLabels[type];
}
