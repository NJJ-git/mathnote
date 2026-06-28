'use client';

import { useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import NoticeEditor from '@/components/NoticeEditor';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';
import { SectionTitle } from '@/components/ui';

export default function EditNoticePage() {
  const params = useParams<{ noticeId: string }>();

  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
        <main className="page-shell">
          <Navbar />
          <SectionTitle title="알림장 수정" subtitle="내용을 수정한 뒤 다시 발행할 수 있습니다." />
          <NoticeEditor noticeId={params.noticeId} />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
