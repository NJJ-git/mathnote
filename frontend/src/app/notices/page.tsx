import Navbar from '@/components/Navbar';
import NoticeList from '@/components/NoticeList';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';

export default function NoticesPage() {
  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN', 'TEACHER', 'STUDENT', 'PARENT']}>
        <main className="page-shell">
          <Navbar />
          <NoticeList />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
