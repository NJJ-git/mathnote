import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main className="page-shell justify-center">
      <div className="card mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
        <p className="text-6xl">🧭</p>
        <h1 className="text-3xl font-bold text-slate-900">페이지를 찾을 수 없습니다</h1>
        <p className="text-sm text-slate-500">
          주소를 다시 확인하거나 대시보드에서 필요한 메뉴로 이동해 주세요.
        </p>
        <div className="flex gap-3">
          <Link href="/dashboard" className="btn-primary">
            대시보드
          </Link>
          <Link href="/login" className="btn-secondary">
            로그인
          </Link>
        </div>
      </div>
    </main>
  );
}
