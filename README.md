# MathNote

> 수학학원 알림장과 학생 상담기록을 안전하게 관리하는 웹 서비스

> [!NOTE]
> 이 프로젝트는 **AI 바이브 코딩(Vibe Coding) 연습용** 프로젝트입니다.
> GitHub Copilot CLI와 함께 실제 서비스 수준의 풀스택 앱을 AI와 협업하여 만드는 과정을 기록합니다.

## 구조

```
mathnote/
├── shared/          # 공유 TypeScript 타입
├── backend/         # Express + Prisma + PostgreSQL API 서버
├── frontend/        # Next.js 14 App Router 웹 앱
└── .github/workflows/  # GitHub Actions CI/CD
```

## 빠른 시작

### 1. 환경변수 설정

```bash
# 백엔드
cp backend/.env.example backend/.env
# backend/.env 파일을 열어 실제 값으로 채워주세요

# 프론트엔드
cp frontend/.env.example frontend/.env.local
```

### 2. 백엔드 실행

```bash
cd backend
npm install
npx prisma migrate dev --name init
npx prisma db seed      # 개발용 초기 계정 생성
npm run dev             # http://localhost:3001
```

### 3. 프론트엔드 실행

```bash
cd frontend
npm install
npm run dev             # http://localhost:3000
```

## 개발용 초기 계정 (seed)

| 역할 | 이메일 | 비밀번호 |
|---|---|---|
| ADMIN (원장) | admin@mathnote.dev | Admin1234! |
| TEACHER (강사) | teacher@mathnote.dev | Teacher1234! |
| STUDENT (학생1) | student1@mathnote.dev | Student1234! |
| STUDENT (학생2) | student2@mathnote.dev | Student1234! |
| PARENT (학부모) | parent@mathnote.dev | Parent1234! |

## 기술 스택

| 영역 | 기술 |
|---|---|
| 백엔드 | Node.js + Express + TypeScript |
| ORM | Prisma |
| DB | PostgreSQL |
| 인증 | JWT (Access 15분 + Refresh 7일, Rotation) |
| 프론트엔드 | Next.js 14 App Router + TypeScript |
| 스타일 | Tailwind CSS |
| 상태 관리 | Zustand + React Query |
| 배포 | Azure App Service (백엔드) + Azure Static Web Apps (프론트엔드) |

## Azure 배포

GitHub Secrets에 아래 값을 등록하세요.

| Secret | 설명 |
|---|---|
| `AZURE_BACKEND_APP_NAME` | App Service 이름 |
| `AZURE_BACKEND_PUBLISH_PROFILE` | App Service 게시 프로필 |
| `AZURE_STATIC_WEB_APPS_TOKEN` | Static Web Apps 배포 토큰 |
| `NEXT_PUBLIC_API_URL` | 백엔드 API URL (https://...) |
| `DATABASE_URL` | PostgreSQL 접속 문자열 (마이그레이션용) |

App Service 환경변수 (Key Vault 참조 권장):

```
DATABASE_URL
JWT_SECRET
JWT_REFRESH_SECRET
GITHUB_TOKEN
CORS_ORIGIN
```
