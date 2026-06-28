'use client';

import { useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import NoticeDetail from '@/components/NoticeDetail';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';

export default function NoticeDetailPage() {
  const params = useParams<{ noticeId: string }>();

  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN', 'TEACHER', 'STUDENT', 'PARENT']}>
        <main className="page-shell">
          <Navbar />
          <NoticeDetail noticeId={params.noticeId} />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
