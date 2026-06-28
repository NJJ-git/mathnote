# 개발 가이드

## 사전 요구사항

- Node.js 20+
- Docker Desktop
- Git

---

## 1. 저장소 클론

```bash
git clone https://github.com/<your-org>/mathnote.git
cd mathnote
```

---

## 2. 환경변수 설정

```bash
cp backend/.env.example backend/.env
```

`backend/.env`를 열어 아래 값을 채워주세요:

```env
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://mathnote:mathnote@localhost:5432/mathnote
JWT_SECRET=<32자 이상 랜덤 문자열>
JWT_REFRESH_SECRET=<32자 이상 랜덤 문자열>
GITHUB_TOKEN=<GitHub PAT — AI 요약 기능용, 없으면 해당 기능 503 반환>
COPILOT_MODEL=gpt-4o
ACCESS_TOKEN_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000
```

프론트엔드는 `NEXT_PUBLIC_API_URL`이 없으면 `http://localhost:3001`을 기본값으로 사용합니다.

---

## 3. DB 실행 (Docker)

최초 1회만 컨테이너 생성:

```bash
docker run -d \
  --name mathnote-db \
  -e POSTGRES_USER=mathnote \
  -e POSTGRES_PASSWORD=mathnote \
  -e POSTGRES_DB=mathnote \
  -p 5432:5432 \
  postgres:16
```

이후부터는:

```bash
docker start mathnote-db
```

---

## 4. 백엔드 실행

```bash
cd backend
npm install

# DB 마이그레이션 (최초 1회 또는 schema 변경 시)
npx prisma migrate dev --name init

# 시드 데이터 삽입 (개발용 계정 생성)
npx prisma db seed

# 개발 서버 시작 (ts-node-dev, 파일 변경 시 자동 재시작)
npm run dev
# → http://localhost:3001
```

---

## 5. 프론트엔드 실행

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

---

## 6. 정상 동작 확인

```bash
# 백엔드 헬스 체크
curl http://localhost:3001/api/health
# → {"status":"ok","timestamp":"..."}

# 프론트엔드
# 브라우저에서 http://localhost:3000 접속
# admin@mathnote.dev / Admin1234! 로 로그인
```

---

## 주요 npm 스크립트

### 백엔드 (`backend/`)

| 스크립트 | 설명 |
|---|---|
| `npm run dev` | ts-node-dev 개발 서버 (포트 3001) |
| `npm run build` | TypeScript 컴파일 |
| `npm run start` | 빌드 결과물 실행 |
| `npm run db:migrate` | Prisma 마이그레이션 실행 |
| `npm run db:generate` | Prisma 클라이언트 재생성 |
| `npm run db:seed` | 시드 데이터 삽입 |

### 프론트엔드 (`frontend/`)

| 스크립트 | 설명 |
|---|---|
| `npm run dev` | Next.js 개발 서버 (포트 3000) |
| `npm run build` | Next.js 프로덕션 빌드 |
| `npm run start` | 빌드 결과물 실행 |
| `npm run lint` | ESLint 검사 |

---

## Prisma 작업

```bash
# 스키마 변경 후 마이그레이션 생성
cd backend
npx prisma migrate dev --name <마이그레이션_이름>

# Prisma Studio (DB GUI)
npx prisma studio
# → http://localhost:5555

# 클라이언트 타입 재생성 (schema 변경 시)
npx prisma generate
```

---

## 아키텍처 결정 사항

### 인증
- **Access Token** (JWT, 15분) + **Refresh Token** (DB 저장, 7일, Rotation)
- Refresh Token은 HttpOnly 쿠키 또는 body로 전달 가능
- 토큰 갱신 시 기존 Refresh Token 폐기 후 새 토큰 발급

### Soft Delete
- `User`, `Student`, `ClassRoom`: `isActive` 필드로 비활성화
- `CounselingRecord`: `deletedAt` 필드로 soft delete

### 역할별 데이터 격리
- 미들웨어(`requireRole`)가 아닌 서비스 레이어에서 `req.user.role`을 기반으로 Prisma 쿼리 `where` 절 분기
- TEACHER는 `TeacherClass → ClassRoom → ClassStudent → Student` 경로로 접근 가능한 학생만 조회/수정

### Zod 쿼리 파라미터 boolean 처리
- `z.coerce.boolean()`은 `Boolean("false") === true`가 되어 `isActive=false`가 올바르게 처리되지 않음
- 해결: `z.preprocess((val) => val === 'false' ? false : val === 'true' ? true : val, z.boolean().optional())` 패턴 사용

### AI 요약 기능
- GitHub Copilot SDK(`@github/copilot-sdk`) 사용
- `GITHUB_TOKEN` 미설정 또는 API 오류 시 503 반환 (graceful degradation)
- Rate limit: 5회/분

---

## 배포 (Azure)

### 백엔드 — Azure App Service

```
빌드: npm run build
시작: node dist/backend/src/index.js
환경변수: App Service 구성 → 애플리케이션 설정
```

### 프론트엔드 — Azure Static Web Apps

```
빌드 명령: cd frontend && npm run build
출력 위치: frontend/.next
```

### GitHub Actions CI/CD

`.github/workflows/` 참고. `main` 브랜치 push 시 자동 배포.

필요한 GitHub Secrets:

| Secret | 설명 |
|---|---|
| `AZURE_BACKEND_APP_NAME` | App Service 이름 |
| `AZURE_BACKEND_PUBLISH_PROFILE` | App Service 게시 프로필 |
| `AZURE_STATIC_WEB_APPS_TOKEN` | Static Web Apps 배포 토큰 |
| `NEXT_PUBLIC_API_URL` | 백엔드 API URL |
| `DATABASE_URL` | 마이그레이션용 DB URL |
