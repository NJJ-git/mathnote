'use client';

import type { PropsWithChildren, ReactNode } from 'react';

export function LoadingSpinner({ className = 'h-5 w-5 border-2' }: { className?: string }) {
  return (
    <span
      className={`${className} inline-block animate-spin rounded-full border-current border-r-transparent`}
      aria-hidden="true"
    />
  );
}

export function LoadingCard({ message = '불러오는 중입니다...' }: { message?: string }) {
  return (
    <div className="card flex min-h-40 flex-col items-center justify-center gap-3 text-slate-500">
      <LoadingSpinner className="h-8 w-8 border-[3px] text-primary" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {message}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="card flex min-h-40 flex-col items-center justify-center gap-2 text-center">
      <p className="text-4xl">📭</p>
      <p className="font-semibold text-slate-800">{title}</p>
      <p className="max-w-md text-sm text-slate-500">{description}</p>
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PagePanel({ children }: PropsWithChildren) {
  return <div className="card">{children}</div>;
}
