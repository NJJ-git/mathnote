# MathNote — PRD (Product Requirements & Developer Reference)

> **이 문서 하나로 새 세션에서 즉시 개발을 이어갈 수 있도록 작성된 완전 참조 문서입니다.**
> AI 바이브 코딩 연습 프로젝트 | 수학학원 관리 웹앱

---

## 목차
1. [프로젝트 개요](#1-프로젝트-개요)
2. [기술 스택](#2-기술-스택)
3. [모노레포 구조](#3-모노레포-구조)
4. [로컬 개발 환경 세팅](#4-로컬-개발-환경-세팅)
5. [데이터베이스 스키마 (ERD)](#5-데이터베이스-스키마-erd)
6. [역할(Role) 권한 정책](#6-역할role-권한-정책)
7. [API 전체 명세](#7-api-전체-명세)
8. [프론트엔드 구조 및 라우팅](#8-프론트엔드-구조-및-라우팅)
9. [공용 타입 (shared/types.ts)](#9-공용-타입-sharedtypests)
10. [환경변수 명세](#10-환경변수-명세)
11. [Azure 프로덕션 배포](#11-azure-프로덕션-배포)
12. [재배포 방법 (운영 명령어)](#12-재배포-방법-운영-명령어)
13. [알려진 이슈 및 주의사항](#13-알려진-이슈-및-주의사항)
14. [향후 개선 과제](#14-향후-개선-과제)

---

## 1. 프로젝트 개요

수학학원을 위한 **관리 웹 애플리케이션**. 관리자·선생님·학생·학부모의 4가지 역할을 지원한다.

| 기능 | 설명 |
|------|------|
| 인증 | JWT 이중 토큰(Access 15분 + Refresh 7일), HttpOnly 쿠키 |
| 사용자 관리 | 관리자가 계정 생성·활성화/비활성화 |
| 학생 관리 | 학생 프로필, 반 배정, 학부모 연결 |
| 반(ClassRoom) 관리 | 선생님·학생 배정 |
| 공지 관리 | 작성/발행/보관, 대상 학생·반 지정, 읽음 확인 |
| 상담 기록 | 학생별 상담 이력 CRUD, 유형 분류 |
| AI 요약 | GitHub Copilot SDK로 상담 기록 AI 요약 생성 |

**레포지토리**: https://github.com/NJJ-git/mathnote  
**프로덕션 URL**: https://ca-frontend-mathnote-okw2fh.niceflower-2a75de5c.koreacentral.azurecontainerapps.io  
**백엔드 API**: https://ca-backend-mathnote-okw2fh.niceflower-2a75de5c.koreacentral.azurecontainerapps.io

---

## 2. 기술 스택

| 레이어 | 기술 |
|--------|------|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| **상태관리** | Zustand (인증), TanStack Query (서버 상태) |
| **Backend** | Node.js + Express, TypeScript |
| **ORM** | Prisma 5 |
| **DB** | PostgreSQL 16 |
| **인증** | JWT (jsonwebtoken), bcryptjs |
| **유효성** | Zod |
| **AI 요약** | @github/copilot-sdk |
| **인프라** | Azure Container Apps, ACR, Key Vault, PostgreSQL Flexible Server |
| **IaC** | Bicep + Azure Developer CLI (azd) |

---

## 3. 모노레포 구조

```
mathnote/
├── shared/
│   └── types.ts              # ★ 프론트·백 공용 타입 (여기만 수정)
├── backend/
│   ├── src/
│   │   ├── index.ts          # Express 앱 진입점
│   │   ├── config/env.ts     # Zod 환경변수 검증
│   │   ├── contracts.ts      # shared/types 재export
│   │   ├── prisma.ts         # PrismaClient 싱글턴
│   │   ├── middleware/
│   │   │   ├── auth.ts       # JWT 인증 미들웨어
│   │   │   └── requireRole.ts # 역할 권한 미들웨어
│   │   ├── routes/           # 라우터 (auth, users, students, classes, notices, counseling-records)
│   │   ├── services/         # 비즈니스 로직
│   │   └── utils/            # errors, password, date
│   ├── prisma/
│   │   ├── schema.prisma     # DB 스키마
│   │   ├── seed.ts           # 시드 (NODE_ENV 분기)
│   │   └── migrations/       # 마이그레이션 파일
│   ├── Dockerfile            # 멀티스테이지, node:20-slim
│   ├── tsconfig.json         # rootDir: ".." (shared 참조용)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/              # Next.js App Router 페이지
│   │   ├── components/       # React 컴포넌트
│   │   ├── lib/
│   │   │   ├── api.ts        # fetch 래퍼 (자동 토큰 갱신)
│   │   │   ├── auth.ts       # 인증 유틸
│   │   │   └── format.ts     # 날짜/텍스트 포맷
│   │   └── stores/
│   │       └── authStore.ts  # Zustand 인증 상태
│   ├── Dockerfile            # Next.js standalone, ARG NEXT_PUBLIC_API_URL
│   └── package.json
├── infra/                    # Bicep IaC
│   ├── main.bicep            # 구독 스코프 진입점
│   ├── main.parameters.json  # azd 환경변수 연동
│   └── modules/
│       ├── resources.bicep   # 전체 Azure 리소스
│       └── acr-pull-role.bicep # AcrPull 역할 (분리 모듈)
├── scripts/
│   ├── postprovision.ps1     # DB 마이그레이션 + Admin 시드 (Windows)
│   └── postprovision.sh      # DB 마이그레이션 + Admin 시드 (Linux)
├── azure.yaml                # azd 배포 설정
└── prd.md                    # ← 이 문서
```

### 중요한 설계 결정
- **`backend/tsconfig.json`의 `rootDir: ".."`**: `shared/types.ts`를 함께 컴파일하기 위함. 빌드 결과는 `backend/dist/backend/src/index.js`
- **Docker context는 항상 레포 루트(`.`)**: `shared/` 폴더 접근을 위해 필수
- **`NEXT_PUBLIC_API_URL`은 빌드 타임 번들링**: `azure.yaml`의 `buildArgs`로 주입, 런타임 환경변수로는 동작 안 함

---

## 4. 로컬 개발 환경 세팅

### 사전 조건
- Node.js 20+, Docker (선택), PostgreSQL 16

### 1단계: 의존성 설치
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2단계: 환경변수 설정
```bash
# backend/.env
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres:password@localhost:5432/mathnote
JWT_SECRET=local_dev_secret_min_32_chars_here_1234
JWT_REFRESH_SECRET=local_refresh_secret_min_32_chars_here_12
GITHUB_TOKEN=              # AI 요약 기능 사용 시 필요 (없으면 503 반환)
CORS_ORIGIN=http://localhost:3000

# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 3단계: DB 초기화
```bash
cd backend
npx prisma migrate dev        # 테이블 생성
npx prisma db seed            # 더미 데이터 (개발환경)
```

개발 시드 계정:
| 역할 | 이메일 | 비밀번호 |
|------|--------|----------|
| 관리자 | admin@mathnote.dev | Admin1234! |
| 원장 | principal@mathnote.dev | Principal1234! |
| 학생1 | student1@mathnote.dev | Student1234! |
| 학부모 | parent@mathnote.dev | Parent1234! |

### 4단계: 서버 실행
```bash
# 터미널 1
cd backend && npm run dev     # http://localhost:3001

# 터미널 2
cd frontend && npm run dev    # http://localhost:3000
```

---

## 5. 데이터베이스 스키마 (ERD)

```
users
  id (uuid PK)
  email (unique)
  password_hash
  name
  role: ADMIN | TEACHER | STUDENT | PARENT
  phone?
  is_active (default: true)
  created_at, updated_at

refresh_tokens
  id, user_id (FK→users), token_hash (unique), expires_at, revoked_at

students
  id, user_id? (FK→users, unique), name, grade, school_name?, memo?
  is_active, created_at, updated_at

parent_students
  id, parent_user_id (FK→users), student_id (FK→students), relation
  UNIQUE(parent_user_id, student_id)

class_rooms
  id, name, description?, schedule_text?, is_active, created_at, updated_at

class_students
  id, class_room_id (FK→class_rooms), student_id (FK→students)
  UNIQUE(class_room_id, student_id)

teacher_classes
  id, teacher_user_id (FK→users), class_room_id (FK→class_rooms)
  UNIQUE(teacher_user_id, class_room_id)

notices
  id, title, body, homework?, materials?, exam_date?, notice_date
  author_user_id (FK→users), status: DRAFT|PUBLISHED|ARCHIVED
  published_at?, created_at, updated_at

notice_target_students
  id, notice_id (FK), student_id (FK), UNIQUE(notice_id, student_id)

notice_target_classes
  id, notice_id (FK), class_room_id (FK), UNIQUE(notice_id, class_room_id)

notice_read_receipts
  id, notice_id (FK), user_id (FK), student_id? (FK), read_at
  UNIQUE(notice_id, user_id)

counseling_records
  id, student_id (FK), author_user_id (FK), counseling_date, type
  type: ACADEMIC|SCORE|ATTITUDE|PARENT_MEETING|GENERAL
  title, content, score_summary?, strengths?, weaknesses?, action_items?
  deleted_at? (소프트 삭제), created_at, updated_at

counseling_record_summaries
  id, student_id (FK), requester_user_id (FK)
  range_from?, range_to?, summary, key_risks?, recommended_actions?
  source_record_count, created_at
```

---

## 6. 역할(Role) 권한 정책

| 기능 | ADMIN | TEACHER | STUDENT | PARENT |
|------|-------|---------|---------|--------|
| 사용자 생성/관리 | ✅ | ❌ | ❌ | ❌ |
| 학생 CRUD | ✅ | ✅ | ❌ | ❌ |
| 반 CRUD | ✅ | ✅ | ❌ | ❌ |
| 공지 작성/수정 | ✅ | ✅ | ❌ | ❌ |
| 공지 읽기 | ✅ | ✅ | ✅(자기 것) | ✅(자녀 것) |
| 상담기록 CRUD | ✅ | ✅(본인 작성) | ❌ | ❌ |
| 상담기록 조회 | ✅ | ✅ | ✅(본인) | ✅(자녀) |
| AI 요약 | ✅ | ✅ | ❌ | ❌ |
| 관리자 화면 | ✅ | ❌ | ❌ | ❌ |

**미들웨어 사용법:**
```typescript
// 인증만 필요
router.get('/path', authenticate, handler)

// 특정 역할 필요
router.post('/path', authenticate, requireRole('ADMIN', 'TEACHER'), handler)
```

---

## 7. API 전체 명세

**Base URL**: `/api`  
**공통 응답 형식**:
```json
{ "success": true, "data": { ... } }
{ "success": false, "error": { "code": "ERROR_CODE", "message": "..." } }
```
**인증**: `Authorization: Bearer <accessToken>` 헤더

---

### 7.1 Auth (`/api/auth`)

| Method | Path | Auth | 설명 |
|--------|------|------|------|
| POST | `/login` | ❌ | 로그인. refreshToken을 HttpOnly 쿠키로 설정 |
| POST | `/refresh` | ❌ | 토큰 갱신. 쿠키 또는 body.refreshToken |
| POST | `/logout` | ❌ | 로그아웃. refreshToken 폐기 |
| GET | `/me` | ✅ | 현재 로그인 사용자 정보 |

**Rate Limit**: login 10회/분, refresh 20회/분

```json
// POST /login body
{ "email": "user@example.com", "password": "password" }

// POST /login 응답
{ "success": true, "data": { "accessToken": "...", "user": { "id", "email", "name", "role" } } }
```

---

### 7.2 Users (`/api/users`) — ADMIN 전용

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 사용자 목록 (query: `role`, `isActive`, `page`, `pageSize`) |
| POST | `/` | 사용자 생성 |
| GET | `/:id` | 사용자 상세 |
| PATCH | `/:id` | 사용자 수정 (name, phone, role) |
| POST | `/:id/activate` | 활성화 |
| POST | `/:id/deactivate` | 비활성화 |
| POST | `/:id/reset-password` | 비밀번호 재설정 |

```json
// POST / body
{ "email": "...", "password": "...", "name": "...", "role": "TEACHER", "phone": "..." }
```

---

### 7.3 Students (`/api/students`) — ADMIN, TEACHER

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 학생 목록 (query: `isActive`, `classId`, `page`, `pageSize`) |
| POST | `/` | 학생 생성 |
| GET | `/:id` | 학생 상세 (반, 학부모 포함) |
| PATCH | `/:id` | 학생 수정 |
| DELETE | `/:id` | 학생 삭제 |

---

### 7.4 Classes (`/api/classes`) — ADMIN, TEACHER

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 반 목록 (query: `isActive`) |
| POST | `/` | 반 생성 |
| GET | `/:id` | 반 상세 (선생님, 학생 포함) |
| PATCH | `/:id` | 반 수정 |
| DELETE | `/:id` | 반 삭제 |
| POST | `/:id/students` | 학생 추가 (`{ studentIds: [...] }`) |
| DELETE | `/:id/students/:studentId` | 학생 제거 |
| POST | `/:id/teachers` | 선생님 추가 (`{ teacherUserIds: [...] }`) |
| DELETE | `/:id/teachers/:teacherUserId` | 선생님 제거 |

---

### 7.5 Notices (`/api/notices`)

| Method | Path | Auth | 설명 |
|--------|------|------|------|
| GET | `/` | ✅ | 공지 목록. 역할별 필터 자동 적용 |
| POST | `/` | ADMIN/TEACHER | 공지 생성 |
| GET | `/:id` | ✅ | 공지 상세 |
| PATCH | `/:id` | ADMIN/TEACHER(작성자) | 공지 수정 |
| DELETE | `/:id` | ADMIN/TEACHER(작성자) | 공지 삭제 |
| POST | `/:id/publish` | ADMIN/TEACHER | 발행 |
| POST | `/:id/archive` | ADMIN/TEACHER | 보관 |
| POST | `/:id/read` | ✅ | 읽음 처리 (`{ studentId? }`) |
| GET | `/:id/read-receipts` | ADMIN/TEACHER | 읽음 현황 목록 |

```
// GET / query params
?from=2024-01-01&to=2024-12-31
&studentId=uuid
&classId=uuid
&readStatus=read|unread|all
&page=1&pageSize=20
```

---

### 7.6 Counseling Records (`/api/counseling-records`)

| Method | Path | Auth | 설명 |
|--------|------|------|------|
| GET | `/` | ✅ | 상담 기록 목록. 역할별 필터 자동 적용 |
| POST | `/` | ADMIN/TEACHER | 상담 기록 생성 |
| GET | `/:id` | ✅ | 상담 기록 상세 |
| PATCH | `/:id` | ADMIN/TEACHER(작성자) | 상담 기록 수정 |
| DELETE | `/:id` | ADMIN/TEACHER(작성자) | 소프트 삭제 |
| GET | `/summary` | ADMIN/TEACHER | AI 요약 생성 (GITHUB_TOKEN 필요) |

```
// GET /summary query params
?studentId=uuid&from=2024-01-01&to=2024-12-31&type=ACADEMIC

// GET /summary 응답
{
  "summary": "...",
  "keyTrends": ["..."],
  "scoreChanges": ["..."],
  "risks": ["..."],
  "recommendedActions": ["..."],
  "sourceRecordCount": 5,
  "disclaimer": "..."
}
// GITHUB_TOKEN 미설정 시: 503 반환
```

---

### 7.7 Health Check

| Method | Path | Auth | 설명 |
|--------|------|------|------|
| GET | `/api/health` | ❌ | 서버 상태 확인 |

```json
{ "status": "ok", "timestamp": "2024-01-01T00:00:00.000Z" }
```

---

## 8. 프론트엔드 구조 및 라우팅

### 페이지 라우팅

| 경로 | 파일 | 역할 | 설명 |
|------|------|------|------|
| `/` | `app/page.tsx` | 모두 | 로그인 상태면 `/dashboard` 리다이렉트 |
| `/login` | `app/login/page.tsx` | 비인증 | 로그인 폼 |
| `/dashboard` | `app/dashboard/page.tsx` | ✅인증 | 역할별 대시보드 |
| `/admin` | `app/admin/page.tsx` | ADMIN | 사용자 관리 (활성/비활성 토글) |
| `/notices` | `app/notices/page.tsx` | ✅인증 | 공지 목록 |
| `/notices/new` | `app/notices/new/page.tsx` | ADMIN/TEACHER | 공지 작성 |
| `/notices/[id]` | `app/notices/[id]/page.tsx` | ✅인증 | 공지 상세 |
| `/notices/[id]/edit` | `app/notices/[id]/edit/page.tsx` | ADMIN/TEACHER | 공지 수정 |
| `/counseling-records` | `app/counseling-records/page.tsx` | ✅인증 | 상담 기록 목록 |
| `/counseling-records/new` | `...new/page.tsx` | ADMIN/TEACHER | 상담 기록 작성 |
| `/counseling-records/[id]` | `...[id]/page.tsx` | ✅인증 | 상담 기록 상세 |
| `/counseling-records/[id]/edit` | `...[id]/edit/page.tsx` | ADMIN/TEACHER | 상담 기록 수정 |

### 주요 컴포넌트

| 컴포넌트 | 역할 |
|----------|------|
| `AuthBootstrap` | 앱 시작 시 `/api/auth/me`로 인증 상태 복원 |
| `ProtectedRoute` | 비인증 시 `/login` 리다이렉트 |
| `RoleGuard` | 역할 미충족 시 접근 차단 |
| `Navbar` | 상단 네비게이션 (역할별 메뉴 표시) |
| `LoginForm` | 로그인 폼 |
| `NoticeList/Detail/Editor` | 공지 관련 UI |
| `CounselingRecordList/Detail/Editor` | 상담 기록 관련 UI |
| `CounselingSummaryCard` | AI 요약 결과 카드 |
| `StudentSelector` | 학생 선택 드롭다운 |
| `ReadReceiptBadge` | 읽음 상태 배지 |

### API 클라이언트 (`src/lib/api.ts`)

```typescript
// 인증 필요 요청 (자동으로 Authorization 헤더 추가, 401 시 토큰 갱신)
import { apiRequest } from '@/lib/api';
const data = await apiRequest<ResponseType>('/api/students', { method: 'GET' });

// API_BASE_URL = NEXT_PUBLIC_API_URL (빌드 시 번들링됨)
```

### 인증 상태 관리 (`src/stores/authStore.ts`)
```typescript
// Zustand store
const { user, accessToken, setAuth, clearAuth } = useAuthStore();
```

---

## 9. 공용 타입 (`shared/types.ts`)

**새 타입 추가 시 이 파일만 수정**하면 프론트·백 양쪽에 반영됨.

```typescript
// 주요 타입 목록
UserRole          // 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT'
ApiResponse<T>    // 공통 응답 래퍼 { success, data?, error? }
LoginRequest / LoginResponse / AuthUser
CreateUserRequest / UserSummary
CreateStudentRequest / StudentSummary / StudentDetail
CreateClassRequest / ClassRoomSummary
CreateNoticeRequest / UpdateNoticeRequest / NoticeListItem / NoticeDetail / ReadReceiptItem
CounselingType    // 'ACADEMIC' | 'SCORE' | 'ATTITUDE' | 'PARENT_MEETING' | 'GENERAL'
CreateCounselingRecordRequest / UpdateCounselingRecordRequest
CounselingRecordListItem / CounselingRecordDetail
CounselingSummaryResponse
PaginatedResponse<T>
```

---

## 10. 환경변수 명세

### Backend (`backend/.env`)

| 변수 | 필수 | 기본값 | 설명 |
|------|------|--------|------|
| `NODE_ENV` | ✅ | development | development / production / test |
| `PORT` | - | 3001 | 서버 포트 |
| `DATABASE_URL` | ✅ | - | PostgreSQL 연결 문자열 |
| `JWT_SECRET` | ✅ | - | JWT 서명 키 (32자 이상) |
| `JWT_REFRESH_SECRET` | ✅ | - | Refresh 토큰 키 (32자 이상) |
| `GITHUB_TOKEN` | - | - | GitHub PAT (Copilot SDK용, AI 요약 기능) |
| `COPILOT_MODEL` | - | gpt-4o | Copilot 모델 |
| `ACCESS_TOKEN_EXPIRES_IN` | - | 15m | Access 토큰 만료 |
| `REFRESH_TOKEN_EXPIRES_IN` | - | 7d | Refresh 토큰 만료 |
| `CORS_ORIGIN` | - | http://localhost:3000 | 허용 Origin (콤마 구분 다수 가능) |

### Frontend (`frontend/.env.local`)

| 변수 | 필수 | 설명 |
|------|------|------|
| `NEXT_PUBLIC_API_URL` | ✅ | 백엔드 API URL. **빌드 시 번들링됨** |

> ⚠️ `NEXT_PUBLIC_*` 변수는 `next build` 시점에 번들에 포함됨. 런타임 환경변수로 변경 불가. Docker 빌드 시 `ARG`로 주입해야 함.

---

## 11. Azure 프로덕션 배포

### 리소스 현황 (Korea Central, rg-prod)

| 리소스 | 이름 |
|--------|------|
| Container Apps Environment | cae-mathnote-okw2fh |
| Backend Container App | ca-backend-mathnote-okw2fh |
| Frontend Container App | ca-frontend-mathnote-okw2fh |
| Container Registry | acrmathnoteokw2fh |
| PostgreSQL Flexible Server | psql-mathnote-okw2fh |
| Key Vault | kv-mathnote-okw2fh |
| Application Insights | appi-mathnote-okw2fh |

### 관리자 계정
- 이메일: `gorun@naver.com`
- 비밀번호: azd 환경변수 `SEED_ADMIN_PASSWORD` 참조

### 배포 아키텍처 주의사항

1. **Docker 빌드 컨텍스트는 레포 루트**  
   `shared/` 참조 때문에 반드시 레포 루트에서 빌드해야 함.

2. **`NEXT_PUBLIC_API_URL` 빌드 인수**  
   `azure.yaml`의 `buildArgs`에서 azd 환경변수 `BACKEND_URL`을 주입.  
   `azd provision` 완료 후에야 `BACKEND_URL`이 설정되므로, `azd provision` → `azd deploy` 순서로 실행.

3. **Prisma binaryTargets**  
   `schema.prisma`에 세 가지 타겟 명시:
   ```
   binaryTargets = ["native", "debian-openssl-1.1.x", "debian-openssl-3.0.x", "linux-musl-openssl-3.0.x"]
   ```
   빌드 환경(1.1.x)과 Azure 런타임(3.0.x)이 다를 수 있으므로 필수.

4. **Container Apps 레지스트리 설정**  
   Bicep에서 `registries: [{ server: acr.loginServer, identity: 'system' }]` 설정 필수.  
   없으면 UNAUTHORIZED 오류 발생.

5. **AcrPull 역할 분리 모듈**  
   `acr-pull-role.bicep`을 별도 모듈로 분리한 이유: Container App 생성 후 principalId가 확정되어야 역할 할당 가능 (순환 종속성 방지).

### Key Vault 시크릿 목록

| 시크릿 이름 | 내용 |
|-------------|------|
| `database-url` | PostgreSQL 연결 문자열 |
| `jwt-secret` | JWT 서명 키 (Bicep uniqueString으로 생성) |
| `jwt-refresh-secret` | Refresh JWT 키 |
| `github-token` | GitHub PAT (조건부, 있을 때만 생성) |

---

## 12. 재배포 방법 (운영 명령어)

### 전체 재배포
```powershell
cd D:\noticeWeb\mathnote
azd provision --environment prod --no-prompt   # 인프라 변경 시
azd deploy --environment prod --no-prompt      # 코드 변경 시
```

### 프론트엔드만 재배포
```powershell
azd deploy frontend --environment prod --no-prompt
```

### 백엔드만 재배포
```powershell
azd deploy backend --environment prod --no-prompt
```

### DB 마이그레이션 재실행
```powershell
.\scripts\postprovision.ps1
```

### GitHub Token 업데이트 (AI 요약 기능)
```powershell
az keyvault secret set `
  --vault-name kv-mathnote-okw2fh `
  --name github-token `
  --value <새토큰>

# Container App 재시작
az containerapp revision restart `
  --name ca-backend-mathnote-okw2fh `
  --resource-group rg-prod
```

### 로그 확인
```powershell
# 백엔드 실시간 로그
az containerapp logs show `
  --name ca-backend-mathnote-okw2fh `
  --resource-group rg-prod `
  --type console --follow

# 시스템 이벤트 (startup probe 실패 등)
az containerapp logs show `
  --name ca-backend-mathnote-okw2fh `
  --resource-group rg-prod `
  --type system --tail 20
```

### azd 환경변수 관리
```powershell
# 값 조회
azd env get-values --environment prod

# 값 설정
azd env set KEY value --environment prod
```

---

## 13. 알려진 이슈 및 주의사항

### ⚠️ 반드시 알아야 할 사항

1. **`NEXT_PUBLIC_API_URL`은 빌드 타임 변수**  
   런타임에 Container App 환경변수로 바꿔도 효과 없음. 재빌드 + 재배포 필요.

2. **`azd up` (provision + deploy 동시 실행) 주의**  
   병렬 실행 시 `BACKEND_URL`이 아직 없는 상태에서 프론트엔드 빌드가 시작될 수 있음.  
   → `azd provision` → `azd deploy` 분리 실행 권장.

3. **Prisma OpenSSL 호환성**  
   `node:20-slim` (Debian)에서 반드시 `openssl curl` 패키지 설치 필요.  
   `node:20-alpine` 사용 시 libssl 오류 발생.

4. **minReplicas 설정**  
   현재 백엔드 `minReplicas: 1` (항상 실행).  
   비용 절감 원하면 `0`으로 변경 가능하나 cold start 60초+ 소요.

5. **`shared/types.ts` 수정 후 양쪽 빌드 확인**  
   프론트·백 모두 `npm run build` 로 타입 오류 없는지 확인 후 배포.

6. **seed.ts NODE_ENV 분기**  
   - `production`: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` 환경변수로 관리자 계정만 생성
   - `development`: 하드코딩된 더미 데이터 전부 생성

---

## 14. 향후 개선 과제

| 우선순위 | 항목 | 설명 |
|----------|------|------|
| 높음 | 비밀번호 변경 기능 | 사용자 본인 비밀번호 변경 API/UI |
| 높음 | 반 목록 화면 | 반 관리 전용 페이지 (현재 admin 화면에서만 일부 가능) |
| 중간 | 이메일 알림 | 공지 발행 시 학부모/학생 이메일 발송 |
| 중간 | 파일 첨부 | 공지에 파일 첨부 (Azure Blob Storage 연동) |
| 중간 | CI/CD | GitHub Actions로 자동 빌드·배포 파이프라인 |
| 낮음 | 테스트 코드 | 서비스 레이어 단위 테스트 |
| 낮음 | 학생 앱 분리 | 학생/학부모 전용 경량 UI |
| 낮음 | Prisma 버전 업 | 현재 5.22.0 → 7.x 메이저 업그레이드 |

---

## 부록: 빠른 개발 체크리스트

새 API 엔드포인트 추가 시:
- [ ] `shared/types.ts`에 Request/Response 타입 추가
- [ ] `backend/src/routes/` 에 라우터 추가
- [ ] `backend/src/services/` 에 비즈니스 로직 구현
- [ ] `backend/src/index.ts` 에 라우터 등록
- [ ] `frontend/src/lib/api.ts` 에 API 호출 함수 추가
- [ ] 프론트엔드 컴포넌트/페이지 구현
- [ ] `prd.md` API 명세 업데이트

새 DB 모델 추가 시:
- [ ] `backend/prisma/schema.prisma` 수정
- [ ] `npx prisma migrate dev --name <이름>` 실행
- [ ] `shared/types.ts` 타입 추가
- [ ] 서비스 레이어 구현
