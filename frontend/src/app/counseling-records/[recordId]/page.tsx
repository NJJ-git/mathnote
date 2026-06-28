'use client';

import { useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import CounselingRecordDetail from '@/components/CounselingRecordDetail';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';

export default function CounselingRecordDetailPage() {
  const params = useParams<{ recordId: string }>();

  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN', 'STUDENT']}>
        <main className="page-shell">
          <Navbar />
          <CounselingRecordDetail recordId={params.recordId} />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
