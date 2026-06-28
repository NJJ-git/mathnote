# API 문서

베이스 URL: `http://localhost:3001` (개발) / `https://api.mathnote.dev` (운영)

모든 요청/응답은 `Content-Type: application/json`.

## 공통 응답 형식

```ts
// 성공
{ "success": true, "data": <T> }

// 실패
{ "success": false, "error": { "code": string, "message": string, "details"?: Record<string, string[]> } }
```

### 공통 에러 코드

| HTTP | code | 설명 |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Zod 입력 검증 실패 |
| 400 | `INVALID_OPERATION` | 비즈니스 규칙 위반 |
| 401 | `UNAUTHORIZED` | 인증 토큰 없음·만료 |
| 403 | `FORBIDDEN` | 권한 없음 |
| 404 | `NOT_FOUND` | 리소스 없음 |
| 409 | `CONFLICT` | 중복 데이터 (unique 제약) |
| 500 | `INTERNAL_SERVER_ERROR` | 서버 오류 |

---

## Auth `/api/auth`

Rate limit: 로그인 10회/분, 토큰 갱신 20회/분

### `POST /api/auth/login`
로그인. Refresh Token은 HttpOnly 쿠키로도 설정됨.

**Request body**
```json
{ "email": "admin@mathnote.dev", "password": "Admin1234!" }
```

**Response `200`**
```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "user": { "id": "uuid", "email": "...", "name": "...", "role": "ADMIN" }
  }
}
```

### `POST /api/auth/refresh`
Access Token 갱신. Refresh Token은 body 또는 쿠키로 전달.

**Request body** (쿠키 사용 시 생략 가능)
```json
{ "refreshToken": "<token>" }
```

**Response `200`** — 로그인과 동일 구조

### `POST /api/auth/logout`
로그아웃. Refresh Token 무효화.

### `GET /api/auth/me`
현재 인증된 사용자 정보 조회. `Authorization: Bearer <token>` 필요.

---

## Users `/api/users`

**모든 엔드포인트: ADMIN 전용**

### `GET /api/users`
사용자 목록 조회.

| Query | 타입 | 설명 |
|---|---|---|
| `role` | `ADMIN\|TEACHER\|STUDENT\|PARENT` | 역할 필터 |
| `isActive` | `true\|false` | 활성 여부 (기본값: `true`) |

**Response `200`** — `UserSummary[]`

### `POST /api/users`
사용자 생성.

```json
{
  "email": "teacher@mathnote.dev",
  "password": "Teacher1234!",
  "name": "김선생",
  "role": "TEACHER",
  "phone": "010-0000-0000"
}
```

**Response `201`** — `UserSummary`

### `GET /api/users/:userId`
특정 사용자 조회.

### `PATCH /api/users/:userId`
사용자 정보 수정. 자기 자신은 `isActive: false` 불가.

```json
{ "name": "새이름", "phone": "010-1111-2222", "isActive": true }
```

### `DELETE /api/users/:userId`
사용자 비활성화(soft delete). 자기 자신 불가.

---

## Students `/api/students`

### `GET /api/students`
학생 목록. 역할에 따라 필터 자동 적용.
- ADMIN: 전체
- TEACHER: 담당 반 학생만
- STUDENT: 본인만
- PARENT: 자녀만

| Query | 타입 | 설명 |
|---|---|---|
| `grade` | `string` | 학년 필터 |
| `classId` | `uuid` | 반 필터 |
| `isActive` | `true\|false` | 활성 여부 (기본값: `true`) |

### `POST /api/students` — ADMIN 전용
학생 등록.

```json
{
  "name": "홍길동",
  "grade": "중2",
  "schoolName": "OO중학교",
  "userId": "uuid (학생 계정 연결, optional)",
  "parentUserIds": ["uuid"],
  "memo": "메모"
}
```

### `GET /api/students/:studentId`
학생 상세. 역할별 접근 제어 적용.

**Response** — `StudentDetail` (parents, classes 포함)

### `PATCH /api/students/:studentId` — ADMIN 전용
학생 활성 상태 수정.

```json
{ "isActive": false }
```

### `DELETE /api/students/:studentId` — ADMIN 전용
학생 비활성화(soft delete).

---

## Classes `/api/classes`

### `GET /api/classes`
반 목록. 역할에 따라 자동 필터.

| Query | 타입 | 설명 |
|---|---|---|
| `isActive` | `true\|false` | 활성 여부 (기본값: `true`) |

### `POST /api/classes` — ADMIN 전용
반 생성.

```json
{
  "name": "중등 심화반",
  "description": "설명",
  "scheduleText": "월수금 19:00~21:00",
  "teacherUserIds": ["uuid"],
  "studentIds": ["uuid"]
}
```

### `GET /api/classes/:classId`
반 상세. teachers, students 포함.

### `PATCH /api/classes/:classId` — ADMIN 전용
반 정보 수정. `teacherUserIds` 지정 시 기존 담당 강사 전체 교체.

```json
{
  "name": "새 이름",
  "isActive": false,
  "teacherUserIds": ["uuid"]
}
```

### `POST /api/classes/:classId/students` — ADMIN 전용
반에 학생 추가.

```json
{ "studentId": "uuid" }
```

### `DELETE /api/classes/:classId/students/:studentId` — ADMIN 전용
반에서 학생 제거.

### `DELETE /api/classes/:classId` — ADMIN 전용
반 비활성화(soft delete).

---

## Notices `/api/notices`

### `GET /api/notices`
알림장 목록 (페이지네이션).

| Query | 타입 | 설명 |
|---|---|---|
| `from` | `YYYY-MM-DD` | 시작일 |
| `to` | `YYYY-MM-DD` | 종료일 |
| `studentId` | `uuid` | 학생 필터 |
| `classId` | `uuid` | 반 필터 |
| `readStatus` | `read\|unread\|all` | 읽음 필터 |
| `page` | `number` | 페이지 (기본 1) |
| `pageSize` | `number` | 페이지당 항목 (기본 20, 최대 100) |

**Response** — `PaginatedResponse<NoticeListItem>`

### `POST /api/notices` — ADMIN, TEACHER
알림장 생성. 대상 학생 또는 반 중 하나 이상 필수.

```json
{
  "title": "이번 주 과제 안내",
  "body": "본문",
  "homework": "수학 p.50~55",
  "materials": "교재, 필기구",
  "examDate": "2024-07-10",
  "noticeDate": "2024-07-01",
  "targetStudentIds": [],
  "targetClassIds": ["uuid"],
  "status": "PUBLISHED"
}
```

### `GET /api/notices/:noticeId`
알림장 상세. 읽음 처리 자동 적용.

### `PATCH /api/notices/:noticeId` — ADMIN, TEACHER
알림장 수정. 작성자 또는 ADMIN만 가능.

### `DELETE /api/notices/:noticeId` — ADMIN, TEACHER
알림장 아카이브(상태 → ARCHIVED).

### `GET /api/notices/:noticeId/read-receipts` — ADMIN, TEACHER
읽음 현황 조회.

**Response** — `ReadReceiptItem[]`

---

## Counseling Records `/api/counseling-records`

### `GET /api/counseling-records`
상담기록 목록 (페이지네이션). ADMIN, TEACHER, STUDENT.

| Query | 타입 | 설명 |
|---|---|---|
| `studentId` | `uuid` | 학생 필터 |
| `from` | `YYYY-MM-DD` | 시작일 |
| `to` | `YYYY-MM-DD` | 종료일 |
| `type` | `CounselingType` | 유형 필터 |
| `page` | `number` | 페이지 |
| `pageSize` | `number` | 페이지당 항목 (최대 100) |

역할별 접근:
- ADMIN: 전체
- TEACHER: 담당 반 학생의 기록만
- STUDENT: 본인 기록만

**Response** — `PaginatedResponse<CounselingRecordListItem>`

### `POST /api/counseling-records` — ADMIN, TEACHER
상담기록 생성.

```json
{
  "studentId": "uuid",
  "counselingDate": "2024-07-01",
  "type": "ACADEMIC",
  "title": "1학기 중간 상담",
  "content": "상담 내용",
  "scoreSummary": "수학 85점",
  "strengths": "집중력 우수",
  "weaknesses": "서술형 부족",
  "actionItems": "서술형 문제 주 3회 연습"
}
```

`CounselingType`: `ACADEMIC` | `SCORE` | `ATTITUDE` | `PARENT_MEETING` | `GENERAL`

TEACHER는 담당 반 소속 학생만 대상으로 생성 가능.

**Response `201`** — `CounselingRecordDetail`

### `GET /api/counseling-records/:recordId`
상담기록 상세. ADMIN, TEACHER, STUDENT.

### `PATCH /api/counseling-records/:recordId` — ADMIN, TEACHER
상담기록 수정. TEACHER는 본인 작성 기록만 수정 가능.

### `DELETE /api/counseling-records/:recordId` — ADMIN, TEACHER
상담기록 soft delete. TEACHER는 본인 작성 기록만 삭제 가능.

### `GET /api/counseling-records/summary` — ADMIN, TEACHER, STUDENT

Rate limit: **5회/분**

GitHub Copilot SDK를 통한 AI 상담 요약 생성.

| Query | 타입 | 설명 |
|---|---|---|
| `studentId` | `uuid` | 대상 학생 |
| `from` | `YYYY-MM-DD` | 시작일 |
| `to` | `YYYY-MM-DD` | 종료일 |
| `type` | `CounselingType` | 유형 필터 |

**Response `200`**
```json
{
  "summary": "전반적 학습 태도 요약...",
  "keyTrends": ["수학 점수 상승 추세"],
  "scoreChanges": ["3월 70 → 7월 85"],
  "risks": ["서술형 취약"],
  "recommendedActions": ["서술형 집중 훈련"],
  "sourceRecordCount": 5,
  "disclaimer": "AI 생성 요약입니다."
}
```

`GITHUB_TOKEN` 미설정 시 `503` 반환.

---

## Health Check

### `GET /api/health`
서버 상태 확인. 인증 불필요.

```json
{ "status": "ok", "timestamp": "2024-07-01T00:00:00.000Z" }
```

---

## 인증 방식

모든 API (health, auth 제외)는 `Authorization` 헤더 필요.

```
Authorization: Bearer <accessToken>
```

Access Token 만료 시 `/api/auth/refresh`로 갱신.

---

## 시드 계정

| 역할 | 이메일 | 비밀번호 |
|---|---|---|
| ADMIN | admin@mathnote.dev | Admin1234! |
| TEACHER | teacher@mathnote.dev | Teacher1234! |
| STUDENT | student1@mathnote.dev | Student1234! |
| STUDENT | student2@mathnote.dev | Student1234! |
| PARENT | parent@mathnote.dev | Parent1234! |
