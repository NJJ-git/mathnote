# ERD (Entity Relationship Diagram)

## Mermaid 다이어그램

```mermaid
erDiagram
    User {
        uuid id PK
        string email UK
        string password_hash
        string name
        enum role "ADMIN|TEACHER|STUDENT|PARENT"
        string phone
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    RefreshToken {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamp expires_at
        timestamp revoked_at
        timestamp created_at
    }

    Student {
        uuid id PK
        uuid user_id FK "nullable, STUDENT 계정 연결"
        string name
        string grade
        string school_name
        string memo
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    ParentStudent {
        uuid id PK
        uuid parent_user_id FK
        uuid student_id FK
        string relation "기본값: 보호자"
        timestamp created_at
    }

    ClassRoom {
        uuid id PK
        string name
        string description
        string schedule_text
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    ClassStudent {
        uuid id PK
        uuid class_room_id FK
        uuid student_id FK
        timestamp created_at
    }

    TeacherClass {
        uuid id PK
        uuid teacher_user_id FK
        uuid class_room_id FK
        timestamp created_at
    }

    Notice {
        uuid id PK
        string title
        text body
        string homework
        string materials
        date exam_date
        date notice_date
        uuid author_user_id FK
        enum status "DRAFT|PUBLISHED|ARCHIVED"
        timestamp published_at
        timestamp created_at
        timestamp updated_at
    }

    NoticeTargetStudent {
        uuid id PK
        uuid notice_id FK
        uuid student_id FK
        timestamp created_at
    }

    NoticeTargetClass {
        uuid id PK
        uuid notice_id FK
        uuid class_room_id FK
        timestamp created_at
    }

    NoticeReadReceipt {
        uuid id PK
        uuid notice_id FK
        uuid user_id FK
        uuid student_id FK "nullable"
        timestamp read_at
    }

    CounselingRecord {
        uuid id PK
        uuid student_id FK
        uuid author_user_id FK
        date counseling_date
        enum type "ACADEMIC|SCORE|ATTITUDE|PARENT_MEETING|GENERAL"
        string title
        text content
        text score_summary
        text strengths
        text weaknesses
        text action_items
        timestamp deleted_at "soft delete"
        timestamp created_at
        timestamp updated_at
    }

    CounselingRecordSummary {
        uuid id PK
        uuid student_id FK
        uuid requester_user_id FK
        date range_from
        date range_to
        text summary
        text key_risks
        text recommended_actions
        int source_record_count
        timestamp created_at
    }

    User ||--o{ RefreshToken : "has"
    User ||--o| Student : "linked as (STUDENT role)"
    User ||--o{ ParentStudent : "parent of"
    User ||--o{ TeacherClass : "teaches"
    User ||--o{ Notice : "authors"
    User ||--o{ CounselingRecord : "authors"
    User ||--o{ CounselingRecordSummary : "requests"
    User ||--o{ NoticeReadReceipt : "reads"

    Student ||--o{ ParentStudent : "has parents"
    Student ||--o{ ClassStudent : "enrolled in"
    Student ||--o{ NoticeTargetStudent : "targeted by"
    Student ||--o{ NoticeReadReceipt : "read by"
    Student ||--o{ CounselingRecord : "subject of"
    Student ||--o{ CounselingRecordSummary : "subject of"

    ClassRoom ||--o{ ClassStudent : "has"
    ClassRoom ||--o{ TeacherClass : "has"
    ClassRoom ||--o{ NoticeTargetClass : "targeted by"

    Notice ||--o{ NoticeTargetStudent : "targets"
    Notice ||--o{ NoticeTargetClass : "targets"
    Notice ||--o{ NoticeReadReceipt : "has"
```

## 테이블 설명

### User
시스템의 모든 계정. 역할(role)에 따라 접근 가능한 데이터가 다름.

- **ADMIN**: 전체 관리
- **TEACHER**: 담당 반의 학생만 접근
- **STUDENT**: 본인 데이터만 접근
- **PARENT**: 자녀 데이터만 접근

### Student
학생 프로필. `User`와 1:1로 연결 가능(userId nullable).  
학생 계정이 없어도 원장이 학생 정보를 독립적으로 등록할 수 있음.

### ClassRoom / ClassStudent / TeacherClass
- `ClassRoom`: 반 정보
- `ClassStudent`: 반-학생 다대다 관계
- `TeacherClass`: 반-강사 다대다 관계

### Notice / NoticeTargetStudent / NoticeTargetClass / NoticeReadReceipt
- 알림장은 특정 학생 또는 반 단위로 발송 가능
- `NoticeReadReceipt`로 읽음 여부 추적
- 상태 흐름: `DRAFT` → `PUBLISHED` → `ARCHIVED`

### CounselingRecord
상담기록. `deleted_at`으로 soft delete 처리.  
TEACHER는 자신의 담당 반 학생 기록만 생성/수정/삭제 가능.

### CounselingRecordSummary
GitHub Copilot SDK를 통해 AI가 생성한 상담 요약본.  
요청 시 기간·타입 필터로 여러 기록을 종합하여 요약.

## 주요 인덱스

| 테이블 | 컬럼 | 이유 |
|---|---|---|
| `counseling_records` | `student_id` | 학생별 기록 조회 |
| `counseling_records` | `author_user_id` | 작성자별 조회 |
| `counseling_records` | `counseling_date` | 날짜 범위 조회 |
| `counseling_records` | `deleted_at` | soft delete 필터링 |
| `users` | `email` (unique) | 로그인 |
| `refresh_tokens` | `token_hash` (unique) | 토큰 검증 |
