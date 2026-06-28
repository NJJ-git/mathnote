import Navbar from '@/components/Navbar';
import CounselingRecordEditor from '@/components/CounselingRecordEditor';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';
import { SectionTitle } from '@/components/ui';

export default function NewCounselingRecordPage() {
  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN']}>
        <main className="page-shell">
          <Navbar />
          <SectionTitle title="상담기록 작성" subtitle="학생 상담 내용을 상세히 기록해 주세요." />
          <CounselingRecordEditor />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
