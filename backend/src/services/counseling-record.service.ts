import type { Prisma } from '@prisma/client';
import type {
  CounselingRecordDetail,
  CounselingRecordListItem,
  CounselingRecordListQuery,
  CounselingSummaryQuery,
  CounselingSummaryResponse,
  CreateCounselingRecordRequest,
  PaginatedResponse,
  UpdateCounselingRecordRequest
} from '../contracts';
import type { AuthenticatedUser } from '../middleware/auth';
import { prisma } from '../prisma';
import { parseDateOnly, toDateString } from '../utils/date';
import { AppError } from '../utils/errors';
import { canAccessCounseling } from './permission.service';
import { generateCounselingSummaryWithCopilot } from './copilot-summary.service';

const detailInclude = {
  student: {
    select: {
      id: true,
      name: true
    }
  },
  author: {
    select: {
      name: true
    }
  }
} satisfies Prisma.CounselingRecordInclude;

const buildWhere = (
  user: AuthenticatedUser,
  query: CounselingRecordListQuery
): Prisma.CounselingRecordWhereInput => {
  const where: Prisma.CounselingRecordWhereInput = {
    deletedAt: null
  };

  if (query.from || query.to) {
    where.counselingDate = {
      gte: query.from ? parseDateOnly(query.from, 'from') : undefined,
      lte: query.to ? parseDateOnly(query.to, 'to') : undefined
    };
  }

  if (query.type) {
    where.type = query.type;
  }

  if (user.role === 'ADMIN') {
    if (query.studentId) {
      where.studentId = query.studentId;
    }

    return where;
  }

  if (user.role === 'TEACHER') {
    const teacherFilter: Prisma.CounselingRecordWhereInput['student'] = {
      classStudents: {
        some: {
          classRoom: {
            teacherClasses: {
              some: { teacherUserId: user.id }
            }
          }
        }
      }
    };
    where.student = teacherFilter;

    if (query.studentId) {
      where.studentId = query.studentId;
    }

    return where;
  }

  if (user.role !== 'STUDENT' || !user.studentId) {
    return { id: '__forbidden__' };
  }

  if (query.studentId && query.studentId !== user.studentId) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다');
  }

  where.studentId = user.studentId;
  return where;
};

export const createCounselingRecord = async (
  user: AuthenticatedUser,
  input: CreateCounselingRecordRequest
): Promise<CounselingRecordDetail> => {
  if (user.role === 'TEACHER') {
    const count = await prisma.classStudent.count({
      where: {
        studentId: input.studentId,
        classRoom: {
          teacherClasses: {
            some: { teacherUserId: user.id }
          }
        }
      }
    });
    if (count === 0) {
      throw new AppError(403, 'FORBIDDEN', '담당 학생에게만 상담기록을 작성할 수 있습니다');
    }
  }

  const created = await prisma.counselingRecord.create({
    data: {
      studentId: input.studentId,
      authorUserId: user.id,
      counselingDate: parseDateOnly(input.counselingDate, 'counselingDate'),
      type: input.type,
      title: input.title,
      content: input.content,
      scoreSummary: input.scoreSummary,
      strengths: input.strengths,
      weaknesses: input.weaknesses,
      actionItems: input.actionItems
    },
    include: detailInclude
  });

  return {
    id: created.id,
    studentId: created.student.id,
    studentName: created.student.name,
    authorName: created.author.name,
    counselingDate: toDateString(created.counselingDate) ?? '',
    type: created.type,
    title: created.title,
    content: created.content,
    scoreSummary: created.scoreSummary,
    strengths: created.strengths,
    weaknesses: created.weaknesses,
    actionItems: created.actionItems,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString()
  };
};

export const listCounselingRecords = async (
  user: AuthenticatedUser,
  query: CounselingRecordListQuery
): Promise<PaginatedResponse<CounselingRecordListItem>> => {
  const page = Math.max(query.page ?? 1, 1);
  const pageSize = Math.min(Math.max(query.pageSize ?? 20, 1), 100);
  const where = buildWhere(user, query);

  const [total, records] = await Promise.all([
    prisma.counselingRecord.count({ where }),
    prisma.counselingRecord.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: [{ counselingDate: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize
    })
  ]);

  return {
    items: records.map((record) => ({
      id: record.id,
      studentId: record.student.id,
      studentName: record.student.name,
      counselingDate: toDateString(record.counselingDate) ?? '',
      type: record.type,
      title: record.title,
      shortPreview: record.content.slice(0, 120),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString()
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(Math.ceil(total / pageSize), 1)
  };
};

export const getCounselingRecord = async (
  user: AuthenticatedUser,
  recordId: string
): Promise<CounselingRecordDetail> => {
  let where: Prisma.CounselingRecordWhereInput;

  if (user.role === 'ADMIN') {
    where = { id: recordId, deletedAt: null };
  } else if (user.role === 'TEACHER') {
    where = {
      id: recordId,
      deletedAt: null,
      student: {
        classStudents: {
          some: {
            classRoom: {
              teacherClasses: {
                some: { teacherUserId: user.id }
              }
            }
          }
        }
      }
    };
  } else {
    where = {
      id: recordId,
      deletedAt: null,
      studentId: user.studentId ?? '__forbidden__'
    };
  }

  const record = await prisma.counselingRecord.findFirst({
    where,
    include: detailInclude
  });

  if (!record) {
    throw new AppError(404, 'NOT_FOUND', '상담기록을 찾을 수 없습니다');
  }

  return {
    id: record.id,
    studentId: record.student.id,
    studentName: record.student.name,
    authorName: record.author.name,
    counselingDate: toDateString(record.counselingDate) ?? '',
    type: record.type,
    title: record.title,
    content: record.content,
    scoreSummary: record.scoreSummary,
    strengths: record.strengths,
    weaknesses: record.weaknesses,
    actionItems: record.actionItems,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
};

export const updateCounselingRecord = async (
  user: AuthenticatedUser,
  recordId: string,
  input: UpdateCounselingRecordRequest
): Promise<CounselingRecordDetail> => {
  const existing = await prisma.counselingRecord.findFirst({
    where: { id: recordId, deletedAt: null }
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', '상담기록을 찾을 수 없습니다');
  }

  if (user.role === 'TEACHER' && existing.authorUserId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', '본인이 작성한 상담기록만 수정할 수 있습니다');
  }

  const updated = await prisma.counselingRecord.update({
    where: { id: recordId },
    data: {
      counselingDate: input.counselingDate
        ? parseDateOnly(input.counselingDate, 'counselingDate')
        : undefined,
      type: input.type,
      title: input.title,
      content: input.content,
      scoreSummary: input.scoreSummary,
      strengths: input.strengths,
      weaknesses: input.weaknesses,
      actionItems: input.actionItems
    },
    include: detailInclude
  });

  return {
    id: updated.id,
    studentId: updated.student.id,
    studentName: updated.student.name,
    authorName: updated.author.name,
    counselingDate: toDateString(updated.counselingDate) ?? '',
    type: updated.type,
    title: updated.title,
    content: updated.content,
    scoreSummary: updated.scoreSummary,
    strengths: updated.strengths,
    weaknesses: updated.weaknesses,
    actionItems: updated.actionItems,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString()
  };
};

export const softDeleteCounselingRecord = async (
  user: AuthenticatedUser,
  recordId: string
): Promise<void> => {
  const existing = await prisma.counselingRecord.findFirst({
    where: { id: recordId, deletedAt: null },
    select: { id: true, authorUserId: true }
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', '상담기록을 찾을 수 없습니다');
  }

  if (user.role === 'TEACHER' && existing.authorUserId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', '본인이 작성한 상담기록만 삭제할 수 있습니다');
  }

  await prisma.counselingRecord.update({
    where: { id: recordId },
    data: { deletedAt: new Date() }
  });
};

export const generateCounselingSummary = async (
  user: AuthenticatedUser,
  query: CounselingSummaryQuery
): Promise<CounselingSummaryResponse> => {
  const studentId = query.studentId ?? user.studentId ?? undefined;

  // STUDENT는 반드시 studentId 필요, ADMIN은 studentId 없으면 전체 조회
  if (user.role !== 'ADMIN' && !studentId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'studentId가 필요합니다');
  }

  if (studentId && !(await canAccessCounseling(user, studentId, prisma))) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다');
  }

  const records = await prisma.counselingRecord.findMany({
    where: {
      deletedAt: null,
      studentId: studentId ?? undefined,
      type: query.type,
      counselingDate: {
        gte: query.from ? parseDateOnly(query.from, 'from') : undefined,
        lte: query.to ? parseDateOnly(query.to, 'to') : undefined
      }
    },
    orderBy: [{ counselingDate: 'asc' }, { createdAt: 'asc' }],
    select: {
      title: true,
      content: true,
      type: true,
      counselingDate: true,
      scoreSummary: true,
      strengths: true,
      weaknesses: true,
      actionItems: true
    }
  });

  if (records.length === 0) {
    return {
      summary: '',
      keyTrends: [],
      scoreChanges: [],
      risks: [],
      recommendedActions: [],
      sourceRecordCount: 0,
      disclaimer: 'AI 요약은 참고용이며 원문 상담기록을 반드시 확인하세요.',
    };
  }

  const summaryResult = await generateCounselingSummaryWithCopilot(
    records.map((record) => ({
      title: record.title,
      content: record.content,
      type: record.type,
      counselingDate: toDateString(record.counselingDate) ?? '',
      scoreSummary: record.scoreSummary,
      strengths: record.strengths,
      weaknesses: record.weaknesses,
      actionItems: record.actionItems
    }))
  );

  if (!summaryResult.ok) {
    throw new AppError(503, 'SUMMARY_UNAVAILABLE', summaryResult.error);
  }

  if (studentId) {
    await prisma.counselingRecordSummary.create({
      data: {
        studentId,
        requesterUserId: user.id,
        rangeFrom: query.from ? parseDateOnly(query.from, 'from') : undefined,
        rangeTo: query.to ? parseDateOnly(query.to, 'to') : undefined,
        summary: summaryResult.data.summary,
        keyRisks: summaryResult.data.risks.join('\n'),
        recommendedActions: summaryResult.data.recommendedActions.join('\n'),
        sourceRecordCount: records.length
      }
    });
  }

  return {
    ...summaryResult.data,
    sourceRecordCount: records.length
  };
};
