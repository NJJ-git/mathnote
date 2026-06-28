'use client';

import { useQuery } from '@tanstack/react-query';
import type { CounselingRecordListQuery, CounselingSummaryResponse } from '@shared/types';
import { api, ApiError } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui';

function queryString(filters: CounselingRecordListQuery) {
  const search = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  return search.toString();
}

function SummaryList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">표시할 내용이 없습니다.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm text-slate-600">
          {items.map((item, index) => (
            <li key={`${title}-${index}`} className="flex gap-2">
              <span className="mt-1">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function CounselingSummaryCard({ filters }: { filters: CounselingRecordListQuery }) {
  const summaryQuery = useQuery<CounselingSummaryResponse, ApiError>({
    queryKey: ['counseling-summary', filters],
    queryFn: () =>
      api.get<CounselingSummaryResponse>(`/api/counseling-records/summary?${queryString(filters)}`),
  });

  if (summaryQuery.isLoading) {
    return (
      <div className="card flex items-center gap-3 text-sm text-slate-600">
        <LoadingSpinner className="h-5 w-5 border-2 text-primary" />
        상담기록 요약 중...
      </div>
    );
  }

  // 에러이거나 상담기록이 없으면 카드 숨김 (목록의 빈 상태 메시지가 표시됨)
  if (summaryQuery.isError || !summaryQuery.data || summaryQuery.data.sourceRecordCount === 0) {
    return null;
  }

  return (
    <div className="card space-y-5 border border-blue-100 bg-gradient-to-br from-blue-50 to-white">
      <div className="flex items-center gap-3">
        <span className="rounded-2xl bg-primary px-3 py-2 text-white">🤖</span>
        <div>
          <h2 className="text-xl font-semibold text-slate-900">AI 상담 요약</h2>
          <p className="text-sm text-slate-500">
            총 {summaryQuery.data.sourceRecordCount}건의 상담기록을 기반으로 요약했습니다.
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 text-sm leading-7 text-slate-700">
        {summaryQuery.data.summary}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <SummaryList title="핵심 경향" items={summaryQuery.data.keyTrends} />
        <SummaryList title="위험 신호" items={summaryQuery.data.risks} />
        <SummaryList title="권장 조치" items={summaryQuery.data.recommendedActions} />
        <SummaryList title="성적 변화" items={summaryQuery.data.scoreChanges} />
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        ⚠️ AI 요약은 참고용이며 원문 상담기록을 반드시 확인하세요.
      </div>
    </div>
  );
}
