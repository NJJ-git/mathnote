import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/utils/password';

const prisma = new PrismaClient();

// 고정 UUID (upsert 키로 사용)
const IDS = {
  CLASS_MAIN:  '00000000-0000-0000-0000-000000000001',
  CLASS_EXTRA: '00000000-0000-0000-0000-000000000002',
};

async function main(): Promise<void> {
  // ── 1. 비밀번호 해시 ──────────────────────────────────────────
  const [adminPw, principalPw, studentPw, parentPw] = await Promise.all([
    hashPassword('Admin1234!'),
    hashPassword('Principal1234!'),
    hashPassword('Student1234!'),
    hashPassword('Parent1234!'),
  ]);

  // ── 2. 사용자 계정 ────────────────────────────────────────────
  // 관리자 (시스템 운영)
  const admin = await prisma.user.upsert({
    where:  { email: 'admin@mathnote.dev' },
    update: { passwordHash: adminPw, name: '관리자', role: 'ADMIN', isActive: true },
    create: { email: 'admin@mathnote.dev', passwordHash: adminPw, name: '관리자', role: 'ADMIN' },
  });

  // 원장 (학원장)
  const principal = await prisma.user.upsert({
    where:  { email: 'principal@mathnote.dev' },
    update: { passwordHash: principalPw, name: '원장', role: 'ADMIN', isActive: true },
    create: { email: 'principal@mathnote.dev', passwordHash: principalPw, name: '원장', role: 'ADMIN' },
  });

  // 기존 teacher 계정 비활성화 (존재하는 경우)
  await prisma.user.updateMany({
    where: { email: 'teacher@mathnote.dev' },
    data:  { isActive: false },
  });

  // 학생 사용자
  const studentUser1 = await prisma.user.upsert({
    where:  { email: 'student1@mathnote.dev' },
    update: { passwordHash: studentPw, name: '김민준', role: 'STUDENT', isActive: true },
    create: { email: 'student1@mathnote.dev', passwordHash: studentPw, name: '김민준', role: 'STUDENT' },
  });
  const studentUser2 = await prisma.user.upsert({
    where:  { email: 'student2@mathnote.dev' },
    update: { passwordHash: studentPw, name: '이서연', role: 'STUDENT', isActive: true },
    create: { email: 'student2@mathnote.dev', passwordHash: studentPw, name: '이서연', role: 'STUDENT' },
  });

  // 학부모
  const parent = await prisma.user.upsert({
    where:  { email: 'parent@mathnote.dev' },
    update: { passwordHash: parentPw, name: '김민준 어머니', role: 'PARENT', isActive: true },
    create: { email: 'parent@mathnote.dev', passwordHash: parentPw, name: '김민준 어머니', role: 'PARENT' },
  });

  // ── 3. 학생 프로필 ────────────────────────────────────────────
  const student1 = await prisma.student.upsert({
    where:  { userId: studentUser1.id },
    update: { name: '김민준', grade: '중2', schoolName: '한강중학교', isActive: true },
    create: { userId: studentUser1.id, name: '김민준', grade: '중2', schoolName: '한강중학교' },
  });
  const student2 = await prisma.student.upsert({
    where:  { userId: studentUser2.id },
    update: { name: '이서연', grade: '중3', schoolName: '마포중학교', isActive: true },
    create: { userId: studentUser2.id, name: '이서연', grade: '중3', schoolName: '마포중학교' },
  });

  // ── 4. 반 ─────────────────────────────────────────────────────
  const classMain = await prisma.classRoom.upsert({
    where:  { id: IDS.CLASS_MAIN },
    update: { name: '중등 심화반', description: '중2·3 수학 심화 수업', scheduleText: '화/목 19:00~21:00', isActive: true },
    create: { id: IDS.CLASS_MAIN, name: '중등 심화반', description: '중2·3 수학 심화 수업', scheduleText: '화/목 19:00~21:00' },
  });
  const classExtra = await prisma.classRoom.upsert({
    where:  { id: IDS.CLASS_EXTRA },
    update: { name: '주말 기초반', description: '중등 수학 기초 보충', scheduleText: '토 10:00~12:00', isActive: true },
    create: { id: IDS.CLASS_EXTRA, name: '주말 기초반', description: '중등 수학 기초 보충', scheduleText: '토 10:00~12:00' },
  });

  // ── 5. 반 배정 ────────────────────────────────────────────────
  // 원장 → 두 반 모두 담당
  for (const classRoom of [classMain, classExtra]) {
    await prisma.teacherClass.upsert({
      where:  { teacherUserId_classRoomId: { teacherUserId: principal.id, classRoomId: classRoom.id } },
      update: {},
      create: { teacherUserId: principal.id, classRoomId: classRoom.id },
    });
  }
  // 학생 → 심화반
  await prisma.classStudent.upsert({
    where:  { classRoomId_studentId: { classRoomId: classMain.id, studentId: student1.id } },
    update: {},
    create: { classRoomId: classMain.id, studentId: student1.id },
  });
  await prisma.classStudent.upsert({
    where:  { classRoomId_studentId: { classRoomId: classMain.id, studentId: student2.id } },
    update: {},
    create: { classRoomId: classMain.id, studentId: student2.id },
  });
  // 이서연 → 기초반도 추가
  await prisma.classStudent.upsert({
    where:  { classRoomId_studentId: { classRoomId: classExtra.id, studentId: student2.id } },
    update: {},
    create: { classRoomId: classExtra.id, studentId: student2.id },
  });

  // ── 6. 학부모 연결 ────────────────────────────────────────────
  await prisma.parentStudent.upsert({
    where:  { parentUserId_studentId: { parentUserId: parent.id, studentId: student1.id } },
    update: { relation: '어머니' },
    create: { parentUserId: parent.id, studentId: student1.id, relation: '어머니' },
  });

  // ── 7. 알림장 더미 데이터 ─────────────────────────────────────
  type NoticeInput = {
    id: string;
    title: string;
    body: string;
    homework?: string;
    materials?: string;
    examDate?: Date;
    noticeDate: Date;
    authorUserId: string;
    status: 'PUBLISHED' | 'DRAFT';
    publishedAt?: Date;
    targetStudentId?: string;
    targetClassId?: string;
  };

  const notices: NoticeInput[] = [
    {
      id: '10000000-0000-0000-0000-000000000001',
      title: '이차방정식 풀이 과제 안내',
      body: '오늘은 이차방정식 근의 공식을 집중적으로 다뤘습니다.\n수업 중 풀지 못한 예제를 반드시 완성해 오세요.',
      homework: 'p.58~61 1~15번 (홀수만)',
      materials: '수학 교재, 오답노트',
      noticeDate: new Date('2026-06-20'),
      authorUserId: principal.id,
      status: 'PUBLISHED',
      publishedAt: new Date('2026-06-20T20:30:00'),
      targetStudentId: student1.id,
    },
    {
      id: '10000000-0000-0000-0000-000000000002',
      title: '단원평가 일정 안내 (이차함수)',
      body: '다음 주 목요일 수업 시작 전 20분간 단원평가를 진행합니다.\n범위: 이차함수 표준형, 꼭짓점, 축의 방정식.',
      examDate: new Date('2026-07-03'),
      noticeDate: new Date('2026-06-20'),
      authorUserId: principal.id,
      status: 'PUBLISHED',
      publishedAt: new Date('2026-06-20T20:35:00'),
      targetClassId: classMain.id,
    },
    {
      id: '10000000-0000-0000-0000-000000000003',
      title: '확률과 통계 예습 안내',
      body: '다음 달부터 확률과 통계 단원을 시작합니다.\n교재 4단원을 미리 읽어오면 수업 이해에 도움이 됩니다.',
      homework: '교재 4단원 예습 (p.120~135)',
      noticeDate: new Date('2026-06-17'),
      authorUserId: admin.id,
      status: 'PUBLISHED',
      publishedAt: new Date('2026-06-17T19:50:00'),
      targetStudentId: student2.id,
    },
    {
      id: '10000000-0000-0000-0000-000000000004',
      title: '6월 마지막 주 수업 변경 안내',
      body: '6월 26일(목) 수업은 원장 외부 일정으로 인해 7시 30분 시작으로 30분 늦게 진행됩니다.\n교재와 필기도구 지참 바랍니다.',
      materials: '수학 교재, 필기도구',
      noticeDate: new Date('2026-06-23'),
      authorUserId: principal.id,
      status: 'PUBLISHED',
      publishedAt: new Date('2026-06-23T18:00:00'),
      targetClassId: classMain.id,
    },
    {
      id: '10000000-0000-0000-0000-000000000005',
      title: '7월 수업료 납부 안내',
      body: '7월 수업료 납부 기간은 6/25(수)~6/30(월)입니다.\n계좌: 국민은행 111-222-333333 (예금주: 매쓰노트학원)',
      noticeDate: new Date('2026-06-24'),
      authorUserId: admin.id,
      status: 'DRAFT',
    },
  ];

  for (const n of notices) {
    const { targetStudentId, targetClassId, id, ...data } = n;
    await prisma.notice.upsert({
      where:  { id },
      update: { ...data },
      create: { id, ...data },
    });
    if (targetStudentId) {
      await prisma.noticeTargetStudent.upsert({
        where:  { noticeId_studentId: { noticeId: id, studentId: targetStudentId } },
        update: {},
        create: { noticeId: id, studentId: targetStudentId },
      });
    }
    if (targetClassId) {
      await prisma.noticeTargetClass.upsert({
        where:  { noticeId_classRoomId: { noticeId: id, classRoomId: targetClassId } },
        update: {},
        create: { noticeId: id, classRoomId: targetClassId },
      });
    }
  }

  // 알림장 읽음 처리 (학생1이 1번, 학부모가 1번 읽음)
  await prisma.noticeReadReceipt.upsert({
    where:  { noticeId_userId: { noticeId: notices[0].id, userId: studentUser1.id } },
    update: {},
    create: { noticeId: notices[0].id, userId: studentUser1.id, studentId: student1.id, readAt: new Date('2026-06-20T21:05:00') },
  });
  await prisma.noticeReadReceipt.upsert({
    where:  { noticeId_userId: { noticeId: notices[0].id, userId: parent.id } },
    update: {},
    create: { noticeId: notices[0].id, userId: parent.id, studentId: student1.id, readAt: new Date('2026-06-20T22:30:00') },
  });

  // ── 8. 상담기록 더미 데이터 ───────────────────────────────────
  type CounselingInput = {
    id: string;
    studentId: string;
    authorUserId: string;
    counselingDate: Date;
    type: 'ACADEMIC' | 'SCORE' | 'ATTITUDE' | 'PARENT_MEETING' | 'GENERAL';
    title: string;
    content: string;
    scoreSummary?: string;
    strengths?: string;
    weaknesses?: string;
    actionItems?: string;
  };

  const counselings: CounselingInput[] = [
    // 김민준 상담기록
    {
      id: '20000000-0000-0000-0000-000000000001',
      studentId: student1.id,
      authorUserId: principal.id,
      counselingDate: new Date('2026-05-08'),
      type: 'SCORE',
      title: '5월 중간고사 성적 분석 상담',
      content: '중간고사 결과를 함께 검토했습니다. 이차방정식 단원은 우수하나 확률 단원에서 실수가 잦습니다. 문제 유형별로 취약 원인을 분석하고 보완 계획을 수립했습니다.',
      scoreSummary: '수학 84점 (전 회 72점 → 12점 상승). 이차방정식 만점, 확률 단원 -8점.',
      strengths: '계산 속도가 빠르고 이차방정식 풀이 과정이 정확합니다.',
      weaknesses: '확률 단원의 경우의 수 세기, 서술형 풀이 과정 기술이 부족합니다.',
      actionItems: '매 수업 전 확률 오답노트 5문제 복습. 서술형 답안 작성 연습 주 2회.',
    },
    {
      id: '20000000-0000-0000-0000-000000000002',
      studentId: student1.id,
      authorUserId: principal.id,
      counselingDate: new Date('2026-06-05'),
      type: 'ATTITUDE',
      title: '학습 태도 면담',
      content: '최근 수업 중 집중력이 떨어지고 숙제 제출이 2회 누락되었습니다. 학생과 면담한 결과 중간고사 이후 긴장이 풀린 것이 원인으로 파악됐습니다. 기말 목표 점수를 함께 설정하고 동기를 다시 부여했습니다.',
      strengths: '솔직하게 자신의 상태를 이야기하고 개선 의지를 보였습니다.',
      weaknesses: '자기 주도 학습 루틴이 무너진 상태.',
      actionItems: '매일 수학 30분 이상 자습 실천. 다음 수업 때 숙제 확인 강화.',
    },
    {
      id: '20000000-0000-0000-0000-000000000003',
      studentId: student1.id,
      authorUserId: principal.id,
      counselingDate: new Date('2026-06-18'),
      type: 'PARENT_MEETING',
      title: '학부모 면담 — 기말고사 대비 계획',
      content: '어머니와 함께 기말고사 대비 계획을 논의했습니다. 이차함수와 확률 단원 집중 보완 방향에 어머니도 동의하셨습니다. 가정에서 자습 환경 개선(핸드폰 보관함 활용)을 부탁드렸습니다.',
      scoreSummary: '현재 성적 추이 공유: 3월 68점 → 4월 72점 → 5월 84점.',
      actionItems: '6월 말까지 기출문제 3회분 풀기. 어머니 확인 서명 후 제출.',
    },
    // 이서연 상담기록
    {
      id: '20000000-0000-0000-0000-000000000004',
      studentId: student2.id,
      authorUserId: principal.id,
      counselingDate: new Date('2026-05-15'),
      type: 'ACADEMIC',
      title: '방정식·부등식 단원 학습 점검',
      content: '이서연 학생은 연립방정식은 잘 이해하고 있으나 이차부등식에서 수직선 표현과 해 집합 기술이 혼동되는 상황입니다. 단계별 예제를 통해 개념을 재정립했습니다.',
      strengths: '개념 이해력이 높고 질문을 적극적으로 합니다.',
      weaknesses: '이차부등식 해를 수직선으로 표현하는 과정에서 오류 발생.',
      actionItems: '부등식 단원 오답노트 작성 후 다음 수업 제출.',
    },
    {
      id: '20000000-0000-0000-0000-000000000005',
      studentId: student2.id,
      authorUserId: admin.id,
      counselingDate: new Date('2026-06-10'),
      type: 'SCORE',
      title: '6월 모의 단원평가 결과 분석',
      content: '6월 내부 단원평가 결과를 분석했습니다. 전반적으로 향상세를 보이고 있으며 특히 함수 단원에서 큰 성장이 있었습니다. 다만 서술형 답안에서 풀이 과정 생략이 여전히 아쉽습니다.',
      scoreSummary: '단원평가 88점. 함수 파트 만점, 서술형 -7점.',
      strengths: '그래프 해석 능력 우수. 개념 적용 속도가 빠름.',
      weaknesses: '서술형에서 계산 결과만 쓰고 과정 기술 생략.',
      actionItems: '서술형 답안 작성 템플릿 제공 후 2주간 연습. 오답 서술형 재작성 과제.',
    },
  ];

  for (const c of counselings) {
    const { id, ...data } = c;
    await prisma.counselingRecord.upsert({
      where:  { id },
      update: { ...data },
      create: { id, ...data },
    });
  }

  // ── 9. 완료 출력 ──────────────────────────────────────────────
  console.log('✅ MathNote seed complete');
  console.log('\n── 계정 ──────────────────────────────────');
  console.log(`  관리자   : admin@mathnote.dev      / Admin1234!`);
  console.log(`  원장     : principal@mathnote.dev  / Principal1234!`);
  console.log(`  학생1    : student1@mathnote.dev   / Student1234!  (김민준, 중2)`);
  console.log(`  학생2    : student2@mathnote.dev   / Student1234!  (이서연, 중3)`);
  console.log(`  학부모   : parent@mathnote.dev     / Parent1234!   (김민준 어머니)`);
  console.log('\n── 반 ────────────────────────────────────');
  console.log(`  중등 심화반 (화/목 19:00) : 김민준, 이서연`);
  console.log(`  주말 기초반 (토 10:00)   : 이서연`);
  console.log('\n── 알림장 5건, 상담기록 5건 생성됨 ──────');
}

main()
  .catch((error) => {
    console.error('❌ Seed failed', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
