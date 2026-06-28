import Navbar from '@/components/Navbar';
import CounselingRecordList from '@/components/CounselingRecordList';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';

export default function CounselingRecordsPage() {
  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN', 'STUDENT']}>
        <main className="page-shell">
          <Navbar />
          <CounselingRecordList />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
