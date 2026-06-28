import { Router } from 'express';
import { z } from 'zod';
import type { ApiResponse, CreateStudentRequest, StudentDetail, StudentSummary } from '../contracts';
import { authenticate } from '../middleware/auth';
import { prisma } from '../prisma';
import { canAccessStudent } from '../services/permission.service';
import { requireRole } from '../middleware/requireRole';

const router = Router();

const createStudentSchema = z.object({
  name: z.string().min(1).max(100),
  grade: z.string().min(1).max(30),
  schoolName: z.string().max(100).optional(),
  userId: z.string().uuid().optional(),
  parentUserIds: z.array(z.string().uuid()).optional(),
  memo: z.string().max(1000).optional()
});

const listStudentsQuerySchema = z.object({
  grade: z.string().optional(),
  classId: z.string().uuid().optional(),
  isActive: z.preprocess(
    (val) => (val === 'false' ? false : val === 'true' ? true : val),
    z.boolean().optional()
  )
});

const updateStudentSchema = z.object({
  isActive: z.boolean()
});

const mapStudentSummary = (student: {
  id: string;
  name: string;
  grade: string;
  schoolName: string | null;
  isActive: boolean;
  userId: string | null;
}): StudentSummary => ({
  id: student.id,
  name: student.name,
  grade: student.grade,
  schoolName: student.schoolName,
  isActive: student.isActive,
  userId: student.userId
});

router.post('/', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = createStudentSchema.parse(req.body) as CreateStudentRequest & { memo?: string };

    const student = await prisma.student.create({
      data: {
        name: body.name,
        grade: body.grade,
        schoolName: body.schoolName,
        userId: body.userId,
        memo: body.memo,
        parentStudents: body.parentUserIds?.length
          ? {
              createMany: {
                data: body.parentUserIds.map((parentUserId) => ({
                  parentUserId,
                  relation: '보호자'
                }))
              }
            }
          : undefined
      }
    });

    const response: ApiResponse<StudentSummary> = {
      success: true,
      data: mapStudentSummary(student)
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const query = listStudentsQuerySchema.parse(req.query);
    const user = req.user!;

    const where =
      user.role === 'ADMIN'
        ? {
            grade: query.grade,
            isActive: query.isActive ?? true,
            classStudents: query.classId
              ? {
                  some: {
                    classRoomId: query.classId
                  }
                }
              : undefined
          }
        : user.role === 'TEACHER'
          ? {
              grade: query.grade,
              isActive: query.isActive ?? true,
              classStudents: {
                some: {
                  classRoom: {
                    teacherClasses: {
                      some: {
                        teacherUserId: user.id
                      }
                    }
                  },
                  classRoomId: query.classId
                }
              }
            }
          : user.role === 'STUDENT'
            ? {
                userId: user.id,
                isActive: query.isActive ?? true
              }
            : {
                isActive: query.isActive ?? true,
                parentStudents: {
                  some: {
                    parentUserId: user.id
                  }
                }
              };

    const students = await prisma.student.findMany({
      where,
      orderBy: [{ grade: 'asc' }, { name: 'asc' }]
    });

    res.json({
      success: true,
      data: students.map(mapStudentSummary)
    } satisfies ApiResponse<StudentSummary[]>);
  } catch (error) {
    next(error);
  }
});

router.get('/:studentId', authenticate, async (req, res, next) => {
  try {
    const user = req.user!;
    const allowed = await canAccessStudent(user, req.params.studentId, prisma);

    if (!allowed) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: '권한이 없습니다'
        }
      } satisfies ApiResponse);
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: req.params.studentId },
      include: {
        parentStudents: {
          include: {
            parent: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        classStudents: {
          include: {
            classRoom: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });

    if (!student) {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: '학생을 찾을 수 없습니다'
        }
      } satisfies ApiResponse);
      return;
    }

    const detail: StudentDetail = {
      id: student.id,
      name: student.name,
      grade: student.grade,
      schoolName: student.schoolName,
      memo: student.memo,
      isActive: student.isActive,
      userId: student.userId,
      parents: student.parentStudents.map((item) => ({
        userId: item.parent.id,
        name: item.parent.name,
        relation: item.relation
      })),
      classes: student.classStudents.map((item) => ({
        classRoomId: item.classRoom.id,
        name: item.classRoom.name
      })),
      createdAt: student.createdAt.toISOString(),
      updatedAt: student.updatedAt.toISOString()
    };

    res.json({
      success: true,
      data: detail
    } satisfies ApiResponse<StudentDetail>);
  } catch (error) {
    next(error);
  }
});

router.patch('/:studentId', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = updateStudentSchema.parse(req.body);
    const student = await prisma.student.update({
      where: { id: req.params.studentId },
      data: {
        isActive: body.isActive
      }
    });

    res.json({
      success: true,
      data: mapStudentSummary(student)
    } satisfies ApiResponse<StudentSummary>);
  } catch (error) {
    next(error);
  }
});

// 학생 비활성화 (soft delete)
router.delete('/:studentId', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    await prisma.student.update({
      where: { id: req.params.studentId },
      data: { isActive: false }
    });
    res.json({ success: true, data: { deactivated: true } } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

export default router;
