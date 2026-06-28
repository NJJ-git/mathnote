import { Router } from 'express';
import { z } from 'zod';
import type { ApiResponse, ClassRoomSummary, CreateClassRequest } from '../contracts';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/requireRole';
import { prisma } from '../prisma';

const router = Router();

const createClassSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  scheduleText: z.string().max(500).optional(),
  teacherUserIds: z.array(z.string().uuid()).optional(),
  studentIds: z.array(z.string().uuid()).optional()
});

const updateClassSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  scheduleText: z.string().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  teacherUserIds: z.array(z.string().uuid()).optional()
});

const listClassesQuerySchema = z.object({
  isActive: z.preprocess(
    (val) => (val === 'false' ? false : val === 'true' ? true : val),
    z.boolean().optional()
  )
});

const addStudentSchema = z.object({
  studentId: z.string().uuid()
});

const mapClassSummary = (classRoom: {
  id: string;
  name: string;
  scheduleText: string | null;
  isActive: boolean;
}): ClassRoomSummary => ({
  id: classRoom.id,
  name: classRoom.name,
  scheduleText: classRoom.scheduleText,
  isActive: classRoom.isActive
});

router.post('/', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = createClassSchema.parse(req.body) as CreateClassRequest;
    const created = await prisma.classRoom.create({
      data: {
        name: body.name,
        description: body.description,
        scheduleText: body.scheduleText,
        teacherClasses: body.teacherUserIds?.length
          ? {
              createMany: {
                data: body.teacherUserIds.map((teacherUserId) => ({ teacherUserId }))
              }
            }
          : undefined,
        classStudents: body.studentIds?.length
          ? {
              createMany: {
                data: body.studentIds.map((studentId) => ({ studentId }))
              }
            }
          : undefined
      }
    });

    res.status(201).json({
      success: true,
      data: mapClassSummary(created)
    } satisfies ApiResponse<ClassRoomSummary>);
  } catch (error) {
    next(error);
  }
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const user = req.user!;
    const query = listClassesQuerySchema.parse(req.query);

    const where =
      user.role === 'ADMIN'
        ? {
            isActive: query.isActive ?? true
          }
        : user.role === 'TEACHER'
          ? {
              isActive: query.isActive ?? true,
              teacherClasses: {
                some: {
                  teacherUserId: user.id
                }
              }
            }
          : user.role === 'STUDENT'
            ? {
                isActive: query.isActive ?? true,
                classStudents: {
                  some: {
                    student: {
                      userId: user.id
                    }
                  }
                }
              }
            : {
                isActive: query.isActive ?? true,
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
              };

    const classes = await prisma.classRoom.findMany({
      where,
      orderBy: { name: 'asc' }
    });

    res.json({
      success: true,
      data: classes.map(mapClassSummary)
    } satisfies ApiResponse<ClassRoomSummary[]>);
  } catch (error) {
    next(error);
  }
});

router.get('/:classId', authenticate, async (req, res, next) => {
  try {
    const user = req.user!;
    const classRoom = await prisma.classRoom.findFirst({
      where:
        user.role === 'ADMIN'
          ? { id: req.params.classId }
          : user.role === 'TEACHER'
            ? {
                id: req.params.classId,
                teacherClasses: {
                  some: {
                    teacherUserId: user.id
                  }
                }
              }
            : user.role === 'STUDENT'
              ? {
                  id: req.params.classId,
                  classStudents: {
                    some: {
                      student: {
                        userId: user.id
                      }
                    }
                  }
                }
              : {
                  id: req.params.classId,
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
            ,
      include: {
        teacherClasses: {
          include: {
            teacher: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        },
        classStudents: {
          include: {
            student: {
              select: {
                id: true,
                name: true,
                grade: true
              }
            }
          }
        }
      }
    });

    if (!classRoom) {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: '반을 찾을 수 없습니다'
        }
      } satisfies ApiResponse);
      return;
    }

    res.json({
      success: true,
      data: {
        ...mapClassSummary(classRoom),
        description: classRoom.description,
        teachers: classRoom.teacherClasses.map((item) => item.teacher),
        students: classRoom.classStudents.map((item) => item.student)
      }
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

router.patch('/:classId', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = updateClassSchema.parse(req.body);

    await prisma.$transaction(async (tx) => {
      await tx.classRoom.update({
        where: { id: req.params.classId },
        data: {
          name: body.name,
          description: body.description,
          scheduleText: body.scheduleText,
          isActive: body.isActive
        }
      });

      if (body.teacherUserIds) {
        await tx.teacherClass.deleteMany({
          where: { classRoomId: req.params.classId }
        });

        if (body.teacherUserIds.length > 0) {
          await tx.teacherClass.createMany({
            data: body.teacherUserIds.map((teacherUserId) => ({
              classRoomId: req.params.classId,
              teacherUserId
            }))
          });
        }
      }
    });

    const updated = await prisma.classRoom.findUnique({
      where: { id: req.params.classId }
    });

    res.json({
      success: true,
      data: updated ? mapClassSummary(updated) : null
    } satisfies ApiResponse<ClassRoomSummary | null>);
  } catch (error) {
    next(error);
  }
});

router.post('/:classId/students', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = addStudentSchema.parse(req.body);
    await prisma.classStudent.create({
      data: {
        classRoomId: req.params.classId,
        studentId: body.studentId
      }
    });

    res.status(201).json({
      success: true,
      data: { classRoomId: req.params.classId, studentId: body.studentId }
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

router.delete(
  '/:classId/students/:studentId',
  authenticate,
  requireRole('ADMIN'),
  async (req, res, next) => {
    try {
      await prisma.classStudent.deleteMany({
        where: {
          classRoomId: req.params.classId,
          studentId: req.params.studentId
        }
      });

      res.json({
        success: true,
        data: { removed: true }
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }
);

// 반 비활성화 (soft delete)
router.delete('/:classId', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    await prisma.classRoom.update({
      where: { id: req.params.classId },
      data: { isActive: false }
    });
    res.json({ success: true, data: { deactivated: true } } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

export default router;
