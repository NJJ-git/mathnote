'use client';

import { type FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ClassRoomSummary,
  CreateClassRequest,
  CreateStudentRequest,
  CreateUserRequest,
  StudentSummary,
  UserRole,
  UserSummary,
} from '@shared/types';
import Navbar from '@/components/Navbar';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';
import { api, ApiError } from '@/lib/api';
import { formatDate, roleLabel } from '@/lib/format';
import { EmptyState, ErrorAlert, LoadingCard, LoadingSpinner, SectionTitle } from '@/components/ui';

const tabs = [
  { id: 'users', label: '사용자 관리' },
  { id: 'students', label: '학생 관리' },
  { id: 'classes', label: '반 관리' },
] as const;

type TabId = (typeof tabs)[number]['id'];

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<TabId>('users');
  const [showInactive, setShowInactive] = useState(false);
  const queryClient = useQueryClient();

  const usersQuery = useQuery<UserSummary[], ApiError>({
    queryKey: ['admin-users', 'active'],
    queryFn: () => api.get<UserSummary[]>('/api/users?isActive=true'),
  });
  const inactiveUsersQuery = useQuery<UserSummary[], ApiError>({
    queryKey: ['admin-users', 'inactive'],
    queryFn: () => api.get<UserSummary[]>('/api/users?isActive=false'),
    enabled: showInactive && activeTab === 'users',
  });
  const studentsQuery = useQuery<StudentSummary[], ApiError>({
    queryKey: ['admin-students', 'active'],
    queryFn: () => api.get<StudentSummary[]>('/api/students?isActive=true'),
  });
  const inactiveStudentsQuery = useQuery<StudentSummary[], ApiError>({
    queryKey: ['admin-students', 'inactive'],
    queryFn: () => api.get<StudentSummary[]>('/api/students?isActive=false'),
    enabled: showInactive && activeTab === 'students',
  });
  const classesQuery = useQuery<ClassRoomSummary[], ApiError>({
    queryKey: ['admin-classes', 'active'],
    queryFn: () => api.get<ClassRoomSummary[]>('/api/classes?isActive=true'),
  });
  const inactiveClassesQuery = useQuery<ClassRoomSummary[], ApiError>({
    queryKey: ['admin-classes', 'inactive'],
    queryFn: () => api.get<ClassRoomSummary[]>('/api/classes?isActive=false'),
    enabled: showInactive && activeTab === 'classes',
  });

  const [userForm, setUserForm] = useState<CreateUserRequest>({
    email: '',
    password: '',
    name: '',
    role: 'TEACHER',
    phone: '',
  });
  const [studentForm, setStudentForm] = useState<CreateStudentRequest>({
    name: '',
    grade: '',
    schoolName: '',
    userId: '',
    parentUserIds: [],
  });
  const [classForm, setClassForm] = useState<CreateClassRequest>({
    name: '',
    description: '',
    scheduleText: '',
    teacherUserIds: [],
    studentIds: [],
  });

  const userMutation = useMutation<unknown, ApiError, CreateUserRequest>({
    mutationFn: (payload) => api.post('/api/users', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setUserForm({ email: '', password: '', name: '', role: 'TEACHER', phone: '' });
    },
  });
  const deleteUserMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (userId) => api.delete(`/api/users/${userId}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
  const activateUserMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (userId) => api.patch(`/api/users/${userId}`, { isActive: true }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
  const studentMutation = useMutation<unknown, ApiError, CreateStudentRequest>({
    mutationFn: (payload) => api.post('/api/students', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-students'] }),
        queryClient.invalidateQueries({ queryKey: ['students'] }),
      ]);
      setStudentForm({ name: '', grade: '', schoolName: '', userId: '', parentUserIds: [] });
    },
  });
  const deleteStudentMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (studentId) => api.delete(`/api/students/${studentId}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-students'] }),
        queryClient.invalidateQueries({ queryKey: ['students'] }),
      ]);
    },
  });
  const activateStudentMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (studentId) => api.patch(`/api/students/${studentId}`, { isActive: true }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-students'] }),
        queryClient.invalidateQueries({ queryKey: ['students'] }),
      ]);
    },
  });
  const classMutation = useMutation<unknown, ApiError, CreateClassRequest>({
    mutationFn: (payload) => api.post('/api/classes', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-classes'] }),
        queryClient.invalidateQueries({ queryKey: ['classes'] }),
      ]);
      setClassForm({
        name: '',
        description: '',
        scheduleText: '',
        teacherUserIds: [],
        studentIds: [],
      });
    },
  });
  const deleteClassMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (classId) => api.delete(`/api/classes/${classId}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-classes'] }),
        queryClient.invalidateQueries({ queryKey: ['classes'] }),
      ]);
    },
  });
  const activateClassMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (classId) => api.patch(`/api/classes/${classId}`, { isActive: true }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-classes'] }),
        queryClient.invalidateQueries({ queryKey: ['classes'] }),
      ]);
    },
  });

  const teacherCandidates = useMemo(
    () => (usersQuery.data ?? []).filter((user) => user.role === 'TEACHER' || user.role === 'ADMIN'),
    [usersQuery.data],
  );
  const parentCandidates = useMemo(
    () => (usersQuery.data ?? []).filter((user) => user.role === 'PARENT'),
    [usersQuery.data],
  );

  const visibleUsers = showInactive ? (inactiveUsersQuery.data ?? []) : (usersQuery.data ?? []);
  const visibleStudents = showInactive ? (inactiveStudentsQuery.data ?? []) : (studentsQuery.data ?? []);
  const visibleClasses = showInactive ? (inactiveClassesQuery.data ?? []) : (classesQuery.data ?? []);

  const loading =
    usersQuery.isLoading ||
    studentsQuery.isLoading ||
    classesQuery.isLoading ||
    (showInactive && activeTab === 'users' && inactiveUsersQuery.isLoading) ||
    (showInactive && activeTab === 'students' && inactiveStudentsQuery.isLoading) ||
    (showInactive && activeTab === 'classes' && inactiveClassesQuery.isLoading);

  if (loading) {
    return (
      <ProtectedRoute>
        <RoleGuard allowedRoles={['ADMIN']}>
          <main className="page-shell">
            <Navbar />
            <LoadingCard message="관리자 화면을 준비하는 중입니다..." />
          </main>
        </RoleGuard>
      </ProtectedRoute>
    );
  }

  const renderUsers = () => (
    <div className="space-y-4">
      <form
        className="card grid gap-4 md:grid-cols-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          userMutation.mutate(userForm);
        }}
      >
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">이름</label>
          <input
            className="input"
            value={userForm.name}
            onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">이메일</label>
          <input
            className="input"
            type="email"
            value={userForm.email}
            onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">비밀번호</label>
          <input
            className="input"
            type="password"
            value={userForm.password}
            onChange={(event) =>
              setUserForm((current) => ({ ...current, password: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">권한</label>
          <select
            className="input"
            value={userForm.role}
            onChange={(event) =>
              setUserForm((current) => ({ ...current, role: event.target.value as UserRole }))
            }
          >
            <option value="ADMIN">관리자</option>
            <option value="TEACHER">강사</option>
            <option value="STUDENT">학생</option>
            <option value="PARENT">학부모</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">전화번호</label>
          <input
            className="input"
            value={userForm.phone || ''}
            onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))}
          />
        </div>
        {userMutation.isError ? (
          <div className="md:col-span-2">
            <ErrorAlert message={userMutation.error.message} />
          </div>
        ) : null}
        <div className="md:col-span-2">
          <button type="submit" className="btn-primary" disabled={userMutation.isPending}>
            {userMutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
            사용자 생성
          </button>
        </div>
      </form>
      {visibleUsers.length === 0 ? (
        <EmptyState
          title={showInactive ? '비활성 사용자가 없습니다' : '사용자가 없습니다'}
          description={showInactive ? '복구할 비활성 사용자 계정이 없습니다.' : '첫 사용자를 등록해 주세요.'}
        />
      ) : (
        <div className="space-y-3">
          {visibleUsers.map((user) => (
            <div key={user.id} className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold text-slate-900">{user.name}</p>
                <p className="text-sm text-slate-500">
                  {user.email} · {roleLabel(user.role)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {user.isActive ? '활성' : '비활성'}
                </span>
                <div className="text-sm text-slate-500">가입일 {formatDate(user.createdAt)}</div>
                <button
                  type="button"
                  className={
                    showInactive
                      ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-40'
                      : 'rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-40'
                  }
                  disabled={deleteUserMutation.isPending || activateUserMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        showInactive
                          ? `${user.name} 계정을 재활성화하시겠습니까?`
                          : `${user.name} 계정을 비활성화하시겠습니까?`,
                      )
                    ) {
                      if (showInactive) {
                        activateUserMutation.mutate(user.id);
                        return;
                      }

                      deleteUserMutation.mutate(user.id);
                    }
                  }}
                >
                  {showInactive ? '재활성화' : '비활성화'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderStudents = () => (
    <div className="space-y-4">
      <form
        className="card grid gap-4 md:grid-cols-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          studentMutation.mutate({
            ...studentForm,
            userId: studentForm.userId || undefined,
            parentUserIds: studentForm.parentUserIds?.length ? studentForm.parentUserIds : undefined,
            schoolName: studentForm.schoolName || undefined,
          });
        }}
      >
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">학생 이름</label>
          <input
            className="input"
            value={studentForm.name}
            onChange={(event) => setStudentForm((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">학년</label>
          <input
            className="input"
            value={studentForm.grade}
            onChange={(event) => setStudentForm((current) => ({ ...current, grade: event.target.value }))}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">학교명</label>
          <input
            className="input"
            value={studentForm.schoolName || ''}
            onChange={(event) =>
              setStudentForm((current) => ({ ...current, schoolName: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">연결 학생 사용자</label>
          <select
            className="input"
            value={studentForm.userId || ''}
            onChange={(event) => setStudentForm((current) => ({ ...current, userId: event.target.value }))}
          >
            <option value="">선택 안 함</option>
            {(usersQuery.data ?? [])
              .filter((user) => user.role === 'STUDENT')
              .map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">학부모 연결</label>
          <div className="grid gap-2 md:grid-cols-2">
            {parentCandidates.map((parent) => {
              const checked = (studentForm.parentUserIds ?? []).includes(parent.id);
              return (
                <label
                  key={parent.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setStudentForm((current) => ({
                        ...current,
                        parentUserIds: checked
                          ? (current.parentUserIds ?? []).filter((id) => id !== parent.id)
                          : [...(current.parentUserIds ?? []), parent.id],
                      }))
                    }
                  />
                  {parent.name}
                </label>
              );
            })}
          </div>
        </div>
        {studentMutation.isError ? (
          <div className="md:col-span-2">
            <ErrorAlert message={studentMutation.error.message} />
          </div>
        ) : null}
        <div className="md:col-span-2">
          <button type="submit" className="btn-primary" disabled={studentMutation.isPending}>
            {studentMutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
            학생 생성
          </button>
        </div>
      </form>
      {visibleStudents.length === 0 ? (
        <EmptyState
          title={showInactive ? '비활성 학생이 없습니다' : '학생이 없습니다'}
          description={showInactive ? '복구할 비활성 학생이 없습니다.' : '학생 정보를 먼저 등록해 주세요.'}
        />
      ) : (
        <div className="space-y-3">
          {visibleStudents.map((student) => (
            <div
              key={student.id}
              className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between"
            >
              <div>
                <p className="font-semibold text-slate-900">{student.name}</p>
                <p className="text-sm text-slate-500">
                  {student.grade}
                  {student.schoolName ? ` · ${student.schoolName}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {student.isActive ? '활성' : '비활성'}
                </span>
                <button
                  type="button"
                  className={
                    showInactive
                      ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-40'
                      : 'rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-40'
                  }
                  disabled={deleteStudentMutation.isPending || activateStudentMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        showInactive
                          ? `${student.name} 학생을 재활성화하시겠습니까?`
                          : `${student.name} 학생을 비활성화하시겠습니까?`,
                      )
                    ) {
                      if (showInactive) {
                        activateStudentMutation.mutate(student.id);
                        return;
                      }

                      deleteStudentMutation.mutate(student.id);
                    }
                  }}
                >
                  {showInactive ? '재활성화' : '비활성화'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderClasses = () => (
    <div className="space-y-4">
      <form
        className="card grid gap-4 md:grid-cols-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          classMutation.mutate({
            ...classForm,
            description: classForm.description || undefined,
            scheduleText: classForm.scheduleText || undefined,
            teacherUserIds: classForm.teacherUserIds?.length ? classForm.teacherUserIds : undefined,
            studentIds: classForm.studentIds?.length ? classForm.studentIds : undefined,
          });
        }}
      >
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">반 이름</label>
          <input
            className="input"
            value={classForm.name}
            onChange={(event) => setClassForm((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">시간표</label>
          <input
            className="input"
            value={classForm.scheduleText || ''}
            onChange={(event) =>
              setClassForm((current) => ({ ...current, scheduleText: event.target.value }))
            }
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">설명</label>
          <textarea
            className="textarea"
            value={classForm.description || ''}
            onChange={(event) =>
              setClassForm((current) => ({ ...current, description: event.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">담당 강사</label>
          <div className="space-y-2">
            {teacherCandidates.map((teacher) => {
              const checked = (classForm.teacherUserIds ?? []).includes(teacher.id);
              return (
                <label
                  key={teacher.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setClassForm((current) => ({
                        ...current,
                        teacherUserIds: checked
                          ? (current.teacherUserIds ?? []).filter((id) => id !== teacher.id)
                          : [...(current.teacherUserIds ?? []), teacher.id],
                      }))
                    }
                  />
                  {teacher.name}
                </label>
              );
            })}
          </div>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">등록 학생</label>
          <div className="space-y-2">
            {(studentsQuery.data ?? []).map((student) => {
              const checked = (classForm.studentIds ?? []).includes(student.id);
              return (
                <label
                  key={student.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setClassForm((current) => ({
                        ...current,
                        studentIds: checked
                          ? (current.studentIds ?? []).filter((id) => id !== student.id)
                          : [...(current.studentIds ?? []), student.id],
                      }))
                    }
                  />
                  {student.name}
                </label>
              );
            })}
          </div>
        </div>
        {classMutation.isError ? (
          <div className="md:col-span-2">
            <ErrorAlert message={classMutation.error.message} />
          </div>
        ) : null}
        <div className="md:col-span-2">
          <button type="submit" className="btn-primary" disabled={classMutation.isPending}>
            {classMutation.isPending ? <LoadingSpinner className="h-4 w-4 border-2" /> : null}
            반 생성
          </button>
        </div>
      </form>
      {visibleClasses.length === 0 ? (
        <EmptyState
          title={showInactive ? '중지된 반이 없습니다' : '반 정보가 없습니다'}
          description={showInactive ? '다시 운영할 비활성 반이 없습니다.' : '새 반을 등록해 주세요.'}
        />
      ) : (
        <div className="space-y-3">
          {visibleClasses.map((classRoom) => (
            <div
              key={classRoom.id}
              className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between"
            >
              <div>
                <p className="font-semibold text-slate-900">{classRoom.name}</p>
                <p className="text-sm text-slate-500">{classRoom.scheduleText || '시간표 정보 없음'}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {classRoom.isActive ? '운영 중' : '중지'}
                </span>
                <button
                  type="button"
                  className={
                    showInactive
                      ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-40'
                      : 'rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-40'
                  }
                  disabled={deleteClassMutation.isPending || activateClassMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        showInactive
                          ? `${classRoom.name} 반을 재활성화하시겠습니까?`
                          : `${classRoom.name} 반을 비활성화하시겠습니까?`,
                      )
                    ) {
                      if (showInactive) {
                        activateClassMutation.mutate(classRoom.id);
                        return;
                      }

                      deleteClassMutation.mutate(classRoom.id);
                    }
                  }}
                >
                  {showInactive ? '재활성화' : '비활성화'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN']}>
        <main className="page-shell">
          <Navbar />
          <SectionTitle title="관리자 화면" subtitle="사용자, 학생, 반 정보를 한 화면에서 관리하세요." />

          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activeTab === tab.id ? 'btn-primary' : 'btn-secondary'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              className={showInactive ? 'btn-secondary' : 'btn-primary'}
              onClick={() => setShowInactive((current) => !current)}
            >
              {showInactive ? '활성 목록 보기' : '비활성 목록 보기'}
            </button>
          </div>

          {usersQuery.isError ||
          inactiveUsersQuery.isError ||
          studentsQuery.isError ||
          inactiveStudentsQuery.isError ||
          classesQuery.isError ||
          inactiveClassesQuery.isError ? (
            <ErrorAlert
              message={
                usersQuery.error?.message ??
                inactiveUsersQuery.error?.message ??
                studentsQuery.error?.message ??
                inactiveStudentsQuery.error?.message ??
                classesQuery.error?.message ??
                inactiveClassesQuery.error?.message ??
                '관리자 데이터를 불러오지 못했습니다.'
              }
            />
          ) : null}

          {activeTab === 'users' ? renderUsers() : null}
          {activeTab === 'students' ? renderStudents() : null}
          {activeTab === 'classes' ? renderClasses() : null}
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
