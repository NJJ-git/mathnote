import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CreateNoticeRequest,
  NoticeDetail,
  NoticeListItem,
  NoticeListQuery,
  PaginatedResponse,
  ReadReceiptItem,
  UpdateNoticeRequest
} from '../contracts';
import type { AuthenticatedUser } from '../middleware/auth';
import { prisma } from '../prisma';
import { canAccessNotice } from './permission.service';
import { AppError } from '../utils/errors';
import { parseDateOnly, toDateString } from '../utils/date';

const getTargetStudentIds = (notice: {
  targetStudents: Array<{ studentId: string }>;
  targetClasses: Array<{
    classRoom: {
      classStudents: Array<{ studentId: string }>;
    };
  }>;
}): string[] => {
  const ids = new Set<string>();

  notice.targetStudents.forEach(({ studentId }) => ids.add(studentId));
  notice.targetClasses.forEach(({ classRoom }) => {
    classRoom.classStudents.forEach(({ studentId }) => ids.add(studentId));
  });

  return Array.from(ids);
};

const noticeBaseInclude = {
  author: {
    select: {
      id: true,
      name: true
    }
  },
  targetStudents: {
    select: {
      studentId: true,
      student: {
        select: {
          id: true,
          name: true
        }
      }
    }
  },
  targetClasses: {
    select: {
      classRoomId: true,
      classRoom: {
        select: {
          id: true,
          name: true,
          classStudents: {
            select: {
              studentId: true
            }
          }
        }
      }
    }
  },
  readReceipts: {
    select: {
      userId: true,
      studentId: true,
      readAt: true
    }
  }
} satisfies Prisma.NoticeInclude;

const buildWhere = (
  user: AuthenticatedUser,
  query: NoticeListQuery
): Prisma.NoticeWhereInput => {
  const andConditions: Prisma.NoticeWhereInput[] = [];

  if (query.from || query.to) {
    andConditions.push({
      noticeDate: {
        gte: query.from ? parseDateOnly(query.from, 'from') : undefined,
        lte: query.to ? parseDateOnly(query.to, 'to') : undefined
      }
    });
  }

  if (query.studentId) {
    andConditions.push({
      OR: [
        {
          targetStudents: {
            some: {
              studentId: query.studentId
            }
          }
        },
        {
          targetClasses: {
            some: {
              classRoom: {
                classStudents: {
                  some: {
                    studentId: query.studentId
                  }
                }
              }
            }
          }
        }
      ]
    });
  }

  if (query.classId) {
    andConditions.push({
      targetClasses: {
        some: {
          classRoomId: query.classId
        }
      }
    });
  }

  if (query.readStatus === 'read') {
    andConditions.push({
      readReceipts: {
        some: {
          userId: user.id
        }
      }
    });
  }

  if (query.readStatus === 'unread') {
    andConditions.push({
      readReceipts: {
        none: {
          userId: user.id
        }
      }
    });
  }

  if (user.role === 'ADMIN') {
    return andConditions.length > 0 ? { AND: andConditions } : {};
  }

  if (user.role === 'TEACHER') {
    andConditions.push({
      OR: [
        { authorUserId: user.id },
        {
          status: 'PUBLISHED',
          OR: [
            {
              targetClasses: {
                some: {
                  classRoom: {
                    teacherClasses: {
                      some: {
                        teacherUserId: user.id
                      }
                    }
                  }
                }
              }
            },
            {
              targetStudents: {
                some: {
                  student: {
                    classStudents: {
                      some: {
                        classRoom: {
                          teacherClasses: {
                            some: {
                              teacherUserId: user.id
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      ]
    });

    return { AND: andConditions };
  }

  if (user.role === 'STUDENT') {
    if (!user.studentId) {
      return { id: '__no_student__' };
    }

    andConditions.push({
      status: 'PUBLISHED',
      OR: [
        {
          targetStudents: {
            some: {
              studentId: user.studentId
            }
          }
        },
        {
          targetClasses: {
            some: {
              classRoom: {
                classStudents: {
                  some: {
                    studentId: user.studentId
                  }
                }
              }
            }
          }
        }
      ]
    });

    return { AND: andConditions };
  }

  andConditions.push({
    status: 'PUBLISHED',
    OR: [
      {
        targetStudents: {
          some: {
            student: {
              parentStudents: {
                some: {
                  parentUserId: user.id
                }
              }
            }
          }
        }
      },
      {
        targetClasses: {
          some: {
            classRoom: {
              classStudents: {
                some: {
                  student: {
                    parentStudents: {
                      some: {
                        parentUserId: user.id
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    ]
  });

  return { AND: andConditions };
};

const ensureTeacherTargets = async (
  userId: string,
  targetStudentIds: string[],
  targetClassIds: string[]
): Promise<void> => {
  const [teacherClasses, teacherStudents] = await Promise.all([
    prisma.teacherClass.findMany({
      where: { teacherUserId: userId },
      select: { classRoomId: true }
    }),
    prisma.classStudent.findMany({
      where: {
        classRoom: {
          teacherClasses: {
            some: {
              teacherUserId: userId
            }
          }
        }
      },
      select: { studentId: true }
    })
  ]);

  const allowedClassIds = new Set(teacherClasses.map((item) => item.classRoomId));
  const allowedStudentIds = new Set(teacherStudents.map((item) => item.studentId));

  const hasInvalidClass = targetClassIds.some((classId) => !allowedClassIds.has(classId));
  const hasInvalidStudent = targetStudentIds.some((studentId) => !allowedStudentIds.has(studentId));

  if (hasInvalidClass || hasInvalidStudent) {
    throw new AppError(403, 'FORBIDDEN', '담당 학생/반에만 알림장을 작성할 수 있습니다');
  }
};

const upsertReadReceipt = async (
  noticeId: string,
  user: AuthenticatedUser,
  notice: Prisma.NoticeGetPayload<{ include: typeof noticeBaseInclude }>
): Promise<Date> => {
  const now = new Date();
  let studentId: string | undefined;

  if (user.role === 'STUDENT' && user.studentId) {
    studentId = user.studentId;
  }

  if (user.role === 'PARENT') {
    const linkedStudentIds = new Set(
      notice.targetStudents.map((item) => item.studentId).concat(
        notice.targetClasses.flatMap((item) => item.classRoom.classStudents.map((student) => student.studentId))
      )
    );

    const relation = await prisma.parentStudent.findFirst({
      where: {
        parentUserId: user.id,
        studentId: {
          in: Array.from(linkedStudentIds)
        }
      },
      select: {
        studentId: true
      }
    });

    studentId = relation?.studentId;
  }

  const receipt = await prisma.noticeReadReceipt.upsert({
    where: {
      noticeId_userId: {
        noticeId,
        userId: user.id
      }
    },
    update: {
      readAt: now,
      studentId
    },
    create: {
      noticeId,
      userId: user.id,
      studentId,
      readAt: now
    }
  });

  return receipt.readAt;
};

export const listNotices = async (
  user: AuthenticatedUser,
  query: NoticeListQuery
): Promise<PaginatedResponse<NoticeListItem>> => {
  const page = Math.max(query.page ?? 1, 1);
  const pageSize = Math.min(Math.max(query.pageSize ?? 20, 1), 100);
  const where = buildWhere(user, query);

  const [total, notices] = await Promise.all([
    prisma.notice.count({ where }),
    prisma.notice.findMany({
      where,
      include: noticeBaseInclude,
      orderBy: [{ noticeDate: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize
    })
  ]);

  const items: NoticeListItem[] = notices.map((notice) => ({
    id: notice.id,
    title: notice.title,
    noticeDate: toDateString(notice.noticeDate) ?? '',
    status: notice.status,
    authorName: notice.author.name,
    targetCount: getTargetStudentIds(notice).length,
    readCount: notice.readReceipts.length,
    isRead: notice.readReceipts.some((receipt) => receipt.userId === user.id),
    createdAt: notice.createdAt.toISOString()
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(Math.ceil(total / pageSize), 1)
  };
};

export const createNotice = async (
  user: AuthenticatedUser,
  input: CreateNoticeRequest
): Promise<NoticeDetail> => {
  const targetStudentIds = input.targetStudentIds ?? [];
  const targetClassIds = input.targetClassIds ?? [];

  if (targetStudentIds.length === 0 && targetClassIds.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', '대상 학생 또는 반을 하나 이상 지정해야 합니다');
  }

  if (user.role === 'TEACHER') {
    await ensureTeacherTargets(user.id, targetStudentIds, targetClassIds);
  }

  const created = await prisma.notice.create({
    data: {
      title: input.title,
      body: input.body,
      homework: input.homework,
      materials: input.materials,
      examDate: input.examDate ? parseDateOnly(input.examDate, 'examDate') : undefined,
      noticeDate: parseDateOnly(input.noticeDate, 'noticeDate'),
      authorUserId: user.id,
      status: input.status,
      publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
      targetStudents: targetStudentIds.length
        ? {
            createMany: {
              data: targetStudentIds.map((studentId) => ({ studentId }))
            }
          }
        : undefined,
      targetClasses: targetClassIds.length
        ? {
            createMany: {
              data: targetClassIds.map((classRoomId) => ({ classRoomId }))
            }
          }
        : undefined
    },
    include: noticeBaseInclude
  });

  return {
    id: created.id,
    title: created.title,
    body: created.body,
    homework: created.homework,
    materials: created.materials,
    examDate: toDateString(created.examDate),
    noticeDate: toDateString(created.noticeDate) ?? '',
    status: created.status,
    authorName: created.author.name,
    authorUserId: created.author.id,
    targetStudents: created.targetStudents.map((item) => ({
      studentId: item.student.id,
      name: item.student.name
    })),
    targetClasses: created.targetClasses.map((item) => ({
      classRoomId: item.classRoom.id,
      name: item.classRoom.name
    })),
    readAt: null,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString()
  };
};

export const getNoticeDetail = async (
  user: AuthenticatedUser,
  noticeId: string
): Promise<NoticeDetail> => {
  const allowed = await canAccessNotice(user, noticeId, prisma as PrismaClient);

  if (!allowed) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다');
  }

  const notice = await prisma.notice.findUnique({
    where: { id: noticeId },
    include: noticeBaseInclude
  });

  if (!notice) {
    throw new AppError(404, 'NOT_FOUND', '알림장을 찾을 수 없습니다');
  }

  const readAt = await upsertReadReceipt(notice.id, user, notice);

  return {
    id: notice.id,
    title: notice.title,
    body: notice.body,
    homework: notice.homework,
    materials: notice.materials,
    examDate: toDateString(notice.examDate),
    noticeDate: toDateString(notice.noticeDate) ?? '',
    status: notice.status,
    authorName: notice.author.name,
    authorUserId: notice.author.id,
    targetStudents: notice.targetStudents.map((item) => ({
      studentId: item.student.id,
      name: item.student.name
    })),
    targetClasses: notice.targetClasses.map((item) => ({
      classRoomId: item.classRoom.id,
      name: item.classRoom.name
    })),
    readAt: readAt.toISOString(),
    createdAt: notice.createdAt.toISOString(),
    updatedAt: notice.updatedAt.toISOString()
  };
};

export const updateNotice = async (
  user: AuthenticatedUser,
  noticeId: string,
  input: UpdateNoticeRequest
): Promise<NoticeDetail> => {
  const existing = await prisma.notice.findUnique({
    where: { id: noticeId },
    select: { id: true, authorUserId: true, publishedAt: true }
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', '알림장을 찾을 수 없습니다');
  }

  if (user.role !== 'ADMIN' && existing.authorUserId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다');
  }

  const nextTargetStudentIds = input.targetStudentIds;
  const nextTargetClassIds = input.targetClassIds;

  if (user.role === 'TEACHER' && (nextTargetStudentIds || nextTargetClassIds)) {
    await ensureTeacherTargets(user.id, nextTargetStudentIds ?? [], nextTargetClassIds ?? []);
  }

  await prisma.$transaction(async (tx) => {
    await tx.notice.update({
      where: { id: noticeId },
      data: {
        title: input.title,
        body: input.body,
        homework: input.homework,
        materials: input.materials,
        examDate:
          input.examDate === undefined
            ? undefined
            : input.examDate
              ? parseDateOnly(input.examDate, 'examDate')
              : null,
        noticeDate: input.noticeDate ? parseDateOnly(input.noticeDate, 'noticeDate') : undefined,
        status: input.status,
        publishedAt:
          input.status === 'PUBLISHED' && !existing.publishedAt ? new Date() : undefined
      }
    });

    if (nextTargetStudentIds) {
      await tx.noticeTargetStudent.deleteMany({ where: { noticeId } });

      if (nextTargetStudentIds.length > 0) {
        await tx.noticeTargetStudent.createMany({
          data: nextTargetStudentIds.map((studentId) => ({ noticeId, studentId }))
        });
      }
    }

    if (nextTargetClassIds) {
      await tx.noticeTargetClass.deleteMany({ where: { noticeId } });

      if (nextTargetClassIds.length > 0) {
        await tx.noticeTargetClass.createMany({
          data: nextTargetClassIds.map((classRoomId) => ({ noticeId, classRoomId }))
        });
      }
    }
  });

  return getNoticeDetail(user, noticeId);
};

export const archiveNotice = async (user: AuthenticatedUser, noticeId: string): Promise<void> => {
  const existing = await prisma.notice.findUnique({
    where: { id: noticeId },
    select: { authorUserId: true }
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', '알림장을 찾을 수 없습니다');
  }

  if (user.role !== 'ADMIN' && existing.authorUserId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다');
  }

  await prisma.notice.update({
    where: { id: noticeId },
    data: { status: 'ARCHIVED' }
  });
};

export const getReadReceipts = async (
  user: AuthenticatedUser,
  noticeId: string
): Promise<ReadReceiptItem[]> => {
  const allowed = await canAccessNotice(user, noticeId, prisma as PrismaClient);

  if (!allowed) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다');
  }

  const notice = await prisma.notice.findUnique({
    where: { id: noticeId },
    include: {
      targetStudents: {
        select: {
          student: {
            select: {
              id: true,
              name: true,
              userId: true,
              parentStudents: {
                select: {
                  parentUserId: true
                }
              }
            }
          }
        }
      },
      targetClasses: {
        select: {
          classRoom: {
            select: {
              classStudents: {
                select: {
                  student: {
                    select: {
                      id: true,
                      name: true,
                      userId: true,
                      parentStudents: {
                        select: {
                          parentUserId: true
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      readReceipts: {
        select: {
          userId: true,
          studentId: true,
          readAt: true
        }
      }
    }
  });

  if (!notice) {
    throw new AppError(404, 'NOT_FOUND', '알림장을 찾을 수 없습니다');
  }

  const studentMap = new Map<
    string,
    { id: string; name: string; userId: string | null; parentUserIds: string[] }
  >();

  notice.targetStudents.forEach(({ student }) => {
    studentMap.set(student.id, {
      id: student.id,
      name: student.name,
      userId: student.userId,
      parentUserIds: student.parentStudents.map((parent) => parent.parentUserId)
    });
  });

  notice.targetClasses.forEach(({ classRoom }) => {
    classRoom.classStudents.forEach(({ student }) => {
      studentMap.set(student.id, {
        id: student.id,
        name: student.name,
        userId: student.userId,
        parentUserIds: student.parentStudents.map((parent) => parent.parentUserId)
      });
    });
  });

  return Array.from(studentMap.values()).map((student) => {
    const studentReceipt = student.userId
      ? notice.readReceipts.find((receipt) => receipt.userId === student.userId)
      : undefined;
    const parentReceipt = notice.readReceipts.find(
      (receipt) =>
        receipt.studentId === student.id && student.parentUserIds.includes(receipt.userId)
    );

    return {
      studentId: student.id,
      studentName: student.name,
      studentReadAt: studentReceipt?.readAt.toISOString() ?? null,
      parentReadAt: parentReceipt?.readAt.toISOString() ?? null,
      isRead: Boolean(studentReceipt || parentReceipt)
    };
  });
};
