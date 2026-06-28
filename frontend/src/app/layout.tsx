import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import Providers from '@/components/Providers';
import AuthBootstrap from '@/components/AuthBootstrap';

export const metadata: Metadata = {
  title: 'MathNote | 수학학원 알림장',
  description: '수학학원 알림장과 상담기록을 관리하는 MathNote 프론트엔드',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Providers>
          <AuthBootstrap />
          {children}
        </Providers>
      </body>
    </html>
  );
}
