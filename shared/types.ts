// ============================================================
// MathNote — Shared TypeScript Types
// frontend / backend 공용. 이 파일에만 타입을 정의하고 양쪽에서 import한다.
// ============================================================

// ──────────────────────────────
// Role
// ──────────────────────────────
export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';

// ──────────────────────────────
// Common API Response
// ──────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

// ──────────────────────────────
// Auth
// ──────────────────────────────
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

// ──────────────────────────────
// User
// ──────────────────────────────
export interface CreateUserRequest {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  phone?: string;
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string | null;
  isActive: boolean;
  createdAt: string;
}

// ──────────────────────────────
// Student
// ──────────────────────────────
export interface CreateStudentRequest {
  name: string;
  grade: string;
  schoolName?: string;
  userId?: string;
  parentUserIds?: string[];
}

export interface StudentSummary {
  id: string;
  name: string;
  grade: string;
  schoolName?: string | null;
  isActive: boolean;
  userId?: string | null;
}

export interface StudentDetail extends StudentSummary {
  memo?: string | null;
  parents: { userId: string; name: string; relation: string }[];
  classes: { classRoomId: string; name: string }[];
  createdAt: string;
  updatedAt: string;
}

// ──────────────────────────────
// ClassRoom
// ──────────────────────────────
export interface CreateClassRequest {
  name: string;
  description?: string;
  scheduleText?: string;
  teacherUserIds?: string[];
  studentIds?: string[];
}

export interface ClassRoomSummary {
  id: string;
  name: string;
  scheduleText?: string | null;
  isActive: boolean;
}

// ──────────────────────────────
// Notice
// ──────────────────────────────
export type NoticeStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface CreateNoticeRequest {
  title: string;
  body: string;
  homework?: string;
  materials?: string;
  examDate?: string;
  noticeDate: string;
  targetStudentIds?: string[];
  targetClassIds?: string[];
  status: 'DRAFT' | 'PUBLISHED';
}

export interface UpdateNoticeRequest {
  title?: string;
  body?: string;
  homework?: string;
  materials?: string;
  examDate?: string;
  noticeDate?: string;
  targetStudentIds?: string[];
  targetClassIds?: string[];
  status?: NoticeStatus;
}

export interface NoticeListQuery {
  from?: string;
  to?: string;
  studentId?: string;
  classId?: string;
  readStatus?: 'read' | 'unread' | 'all';
  page?: number;
  pageSize?: number;
}

export interface NoticeListItem {
  id: string;
  title: string;
  noticeDate: string;
  status: NoticeStatus;
  authorName: string;
  targetCount: number;
  readCount: number;
  isRead?: boolean;
  createdAt: string;
}

export interface NoticeDetail {
  id: string;
  title: string;
  body: string;
  homework?: string | null;
  materials?: string | null;
  examDate?: string | null;
  noticeDate: string;
  status: NoticeStatus;
  authorName: string;
  authorUserId: string;
  targetStudents: { studentId: string; name: string }[];
  targetClasses: { classRoomId: string; name: string }[];
  readAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReadReceiptItem {
  studentId: string;
  studentName: string;
  parentReadAt?: string | null;
  studentReadAt?: string | null;
  isRead: boolean;
}

// ──────────────────────────────
// Counseling Record
// ──────────────────────────────
export type CounselingType =
  | 'ACADEMIC'
  | 'SCORE'
  | 'ATTITUDE'
  | 'PARENT_MEETING'
  | 'GENERAL';

export interface CreateCounselingRecordRequest {
  studentId: string;
  counselingDate: string;
  type: CounselingType;
  title: string;
  content: string;
  scoreSummary?: string;
  strengths?: string;
  weaknesses?: string;
  actionItems?: string;
}

export interface UpdateCounselingRecordRequest {
  counselingDate?: string;
  type?: CounselingType;
  title?: string;
  content?: string;
  scoreSummary?: string;
  strengths?: string;
  weaknesses?: string;
  actionItems?: string;
}

export interface CounselingRecordListQuery {
  studentId?: string;
  from?: string;
  to?: string;
  type?: CounselingType;
  page?: number;
  pageSize?: number;
}

export interface CounselingRecordListItem {
  id: string;
  studentId: string;
  studentName: string;
  counselingDate: string;
  type: CounselingType;
  title: string;
  shortPreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface CounselingRecordDetail {
  id: string;
  studentId: string;
  studentName: string;
  authorName: string;
  counselingDate: string;
  type: CounselingType;
  title: string;
  content: string;
  scoreSummary?: string | null;
  strengths?: string | null;
  weaknesses?: string | null;
  actionItems?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CounselingSummaryQuery {
  studentId?: string;
  from?: string;
  to?: string;
  type?: CounselingType;
}

export interface CounselingSummaryResponse {
  summary: string;
  keyTrends: string[];
  scoreChanges: string[];
  risks: string[];
  recommendedActions: string[];
  sourceRecordCount: number;
  disclaimer: string;
}

// ──────────────────────────────
// Pagination
// ──────────────────────────────
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
