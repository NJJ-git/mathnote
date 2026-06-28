import Navbar from '@/components/Navbar';
import NoticeEditor from '@/components/NoticeEditor';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';
import { SectionTitle } from '@/components/ui';

export default function NewNoticePage() {
  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
        <main className="page-shell">
          <Navbar />
          <SectionTitle title="새 알림장 작성" subtitle="학생 또는 반을 선택해 알림장을 등록하세요." />
          <NoticeEditor />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
