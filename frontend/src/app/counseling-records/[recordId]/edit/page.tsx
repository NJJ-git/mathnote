'use client';

import { useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import CounselingRecordEditor from '@/components/CounselingRecordEditor';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';
import { SectionTitle } from '@/components/ui';

export default function EditCounselingRecordPage() {
  const params = useParams<{ recordId: string }>();

  return (
    <ProtectedRoute>
      <RoleGuard allowedRoles={['ADMIN']}>
        <main className="page-shell">
          <Navbar />
          <SectionTitle
            title="상담기록 수정"
            subtitle="기존 상담 내용을 보완하고 후속 조치를 업데이트하세요."
          />
          <CounselingRecordEditor recordId={params.recordId} />
        </main>
      </RoleGuard>
    </ProtectedRoute>
  );
}
