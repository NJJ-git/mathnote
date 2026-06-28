import { formatDateTime } from '@/lib/format';

interface ReadReceiptBadgeProps {
  isRead?: boolean;
  readAt?: string | null;
}

export default function ReadReceiptBadge({ isRead, readAt }: ReadReceiptBadgeProps) {
  return isRead ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
      ✅ 읽음 {readAt ? `· ${formatDateTime(readAt)}` : ''}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700">
      🔔 미확인
    </span>
  );
}
