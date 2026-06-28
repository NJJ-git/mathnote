# 프로젝트 구조

## 개요

MathNote는 수학학원 전용 알림장·상담기록 관리 웹 서비스로, **모노레포** 구조로 구성되어 있습니다.

```
mathnote/
├── shared/                     # 프론트·백 공용 TypeScript 타입
│   └── types.ts
├── backend/                    # Express API 서버 (포트 3001)
│   ├── prisma/
│   │   ├── schema.prisma       # DB 스키마 (PostgreSQL)
│   │   ├── seed.ts             # 개발용 초기 데이터
│   │   └── migrations/         # Prisma 마이그레이션 파일
│   └── src/
│       ├── index.ts            # 앱 진입점, 전역 에러 핸들러
│       ├── prisma.ts           # Prisma 클라이언트 싱글턴
│       ├── contracts.ts        # shared/types re-export
│       ├── express.d.ts        # req.user 타입 확장
│       ├── config/
│       │   └── env.ts          # 환경변수 파싱 (zod)
│       ├── middleware/
│       │   ├── auth.ts         # JWT 검증 → req.user 주입
│       │   └── requireRole.ts  # 역할 기반 접근 제어
│       ├── routes/
│       │   ├── auth.routes.ts
│       │   ├── users.routes.ts
│       │   ├── students.routes.ts
│       │   ├── classes.routes.ts
│       │   ├── notices.routes.ts
│       │   └── counseling-records.routes.ts
│       ├── services/
│       │   ├── auth.service.ts
│       │   ├── notice.service.ts
│       │   ├── counseling-record.service.ts
│       │   ├── permission.service.ts
│       │   └── copilot-summary.service.ts
│       └── utils/
│           ├── errors.ts       # AppError 클래스
│           └── password.ts     # bcrypt 헬퍼
├── frontend/                   # Next.js 14 App Router (포트 3000)
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx        # 루트 → /dashboard 리다이렉트
│       │   ├── login/
│       │   ├── dashboard/
│       │   ├── admin/          # 사용자·학생·반 관리 (ADMIN 전용)
│       │   ├── notices/        # 알림장 목록·상세·작성
│       │   └── counseling-records/  # 상담기록 목록·상세·작성
│       ├── components/
│       │   ├── Navbar.tsx
│       │   ├── ProtectedRoute.tsx
│       │   ├── RoleGuard.tsx
│       │   └── ui/             # 공통 UI 컴포넌트
│       ├── lib/
│       │   ├── api.ts          # fetch 래퍼 + ApiError
│       │   └── format.ts       # 날짜·역할 포맷 헬퍼
│       └── stores/
│           └── auth.store.ts   # Zustand 인증 상태
└── docs/                       # 프로젝트 문서
```

## 기술 스택

| 영역 | 기술 | 버전 |
|---|---|---|
| 백엔드 런타임 | Node.js + Express | Express 4 |
| 언어 | TypeScript | 5.5 |
| ORM | Prisma | 5.14 |
| DB | PostgreSQL | Docker (개발) |
| 인증 | JWT (Access 15분 + Refresh 7일, Rotation) | jsonwebtoken 9 |
| 입력 검증 | Zod | 3.23 |
| 레이트 리밋 | express-rate-limit | 7.3 |
| AI 요약 | GitHub Copilot SDK | 1.0 |
| 프론트엔드 | Next.js 14 App Router | 14 |
| 스타일 | Tailwind CSS | 3 |
| 서버 상태 | TanStack React Query | 5 |
| 클라이언트 상태 | Zustand | 4 |
| 배포 (예정) | Azure App Service + Static Web Apps | - |

## 역할(Role) 체계

| Role | 설명 | 주요 권한 |
|---|---|---|
| `ADMIN` | 원장 | 전체 사용자·학생·반 관리, 모든 데이터 조회/수정 |
| `TEACHER` | 강사 | 담당 반 학생 조회, 상담기록 작성/수정, 알림장 작성 |
| `STUDENT` | 학생 | 본인 알림장·상담기록 조회 |
| `PARENT` | 학부모 | 자녀 알림장 조회 |

## 개발 환경 실행 순서

```powershell
# 1. DB (Docker)
docker start mathnote-db

# 2. 백엔드
cd backend
npm run dev          # ts-node-dev, 포트 3001

# 3. 프론트엔드
cd frontend
npm run dev          # Next.js, 포트 3000
```

## 환경변수

### backend/.env

| 변수 | 설명 | 예시 |
|---|---|---|
| `DATABASE_URL` | PostgreSQL 접속 URL | `postgresql://user:pass@localhost:5432/mathnote` |
| `JWT_SECRET` | Access Token 서명 키 | 32자 이상 랜덤 문자열 |
| `JWT_REFRESH_SECRET` | Refresh Token 서명 키 | 32자 이상 랜덤 문자열 |
| `GITHUB_TOKEN` | Copilot SDK 토큰 (AI 요약 기능) | GitHub PAT |
| `COPILOT_MODEL` | AI 모델명 | `gpt-4o` |
| `ACCESS_TOKEN_EXPIRES_IN` | Access Token 만료 | `15m` |
| `REFRESH_TOKEN_EXPIRES_IN` | Refresh Token 만료 | `7d` |
| `CORS_ORIGIN` | 허용 Origin | `http://localhost:3000` |
| `PORT` | 서버 포트 | `3001` |

### frontend/.env.local

| 변수 | 설명 | 예시 |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | 백엔드 API 베이스 URL | `http://localhost:3001` |
