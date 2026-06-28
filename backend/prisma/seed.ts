import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/utils/password';

const prisma = new PrismaClient();
const isProd = process.env.NODE_ENV === 'production';

// 고정 UUID (upsert 키로 사용) — 개발 환경 전용
const IDS = {
  CLASS_MAIN:  '00000000-0000-0000-0000-000000000001',
  CLASS_EXTRA: '00000000-0000-0000-0000-000000000002',
};

async function seedProduction(): Promise<void> {
  const adminEmail    = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error('SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD 환경변수가 필요합니다');
  }

  const adminPw = await hashPassword(adminPassword);
  await prisma.user.upsert({
    where:  { email: adminEmail },
    update: { passwordHash: adminPw, name: '관리자', role: 'ADMIN', isActive: true },
    create: { email: adminEmail, passwordHash: adminPw, name: '관리자', role: 'ADMIN' },
  });

  console.log(`✅ Admin 계정 생성 완료: ${adminEmail}`);
}

async function seedDevelopment(): Promise<void> {
  const [adminPw, principalPw, studentPw, parentPw] = await Promise.all([
    hashPassword('Admin1234!'),
    hashPassword('Principal1234!'),
    hashPassword('Student1234!'),
    hashPassword('Parent1234!'),
  ]);

  const admin = await prisma.user.upsert({
    where:  { email: 'admin@mathnote.dev' },
    update: { passwordHash: adminPw, name: '관리자', role: 'ADMIN', isActive: true },
    create: { email: 'admin@mathnote.dev', passwordHash: adminPw, name: '관리자', role: 'ADMIN' },
  });

  const principal = await prisma.user.upsert({
    where:  { email: 'principal@mathnote.dev' },
    update: { passwordHash: principalPw, name: '원장', role: 'ADMIN', isActive: true },
    create: { email: 'principal@mathnote.dev', passwordHash: principalPw, name: '원장', role: 'ADMIN' },
  });

  await prisma.user.updateMany({
    where: { email: 'teacher@mathnote.dev' },
    data:  { isActive: false },
  });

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

  const parent = await prisma.user.upsert({
    where:  { email: 'parent@mathnote.dev' },
    update: { passwordHash: parentPw, name: '김민준 어머니', role: 'PARENT', isActive: true },
    create: { email: 'parent@mathnote.dev', passwordHash: parentPw, name: '김민준 어머니', role: 'PARENT' },
  });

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

  for (const classRoom of [classMain, classExtra]) {
    await prisma.teacherClass.upsert({
      where:  { teacherUserId_classRoomId: { teacherUserId: principal.id, classRoomId: classRoom.id } },
      update: {},
      create: { teacherUserId: principal.id, classRoomId: classRoom.id },
    });
  }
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
  await prisma.classStudent.upsert({
    where:  { classRoomId_studentId: { classRoomId: classExtra.id, studentId: student2.id } },
    update: {},
    create: { classRoomId: classExtra.id, studentId: student2.id },
  });
  await prisma.parentStudent.upsert({
    where:  { parentUserId_studentId: { parentUserId: parent.id, studentId: student1.id } },
    update: { relation: '어머니' },
    create: { parentUserId: parent.id, studentId: student1.id, relation: '어머니' },
  });

  console.log('✅ 개발용 시드 데이터 생성 완료');
  console.log('  관리자  : admin@mathnote.dev / Admin1234!');
  console.log('  원장    : principal@mathnote.dev / Principal1234!');
  console.log('  학생1   : student1@mathnote.dev / Student1234!');
  console.log('  학생2   : student2@mathnote.dev / Student1234!');
  console.log('  학부모  : parent@mathnote.dev / Parent1234!');
  void admin;
}

async function main(): Promise<void> {
  if (isProd) {
    await seedProduction();
  } else {
    await seedDevelopment();
  }
}

main()
  .catch((error) => {
    console.error('❌ Seed failed', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


