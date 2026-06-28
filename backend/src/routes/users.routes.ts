import { Router } from 'express';
import { z } from 'zod';
import type { ApiResponse, CreateUserRequest, UserSummary } from '../contracts';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/requireRole';
import { prisma } from '../prisma';
import { hashPassword } from '../utils/password';

const router = Router();

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(100),
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT', 'PARENT']),
  phone: z.string().min(1).max(30).optional()
});

const listUsersQuerySchema = z.object({
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT', 'PARENT']).optional(),
  isActive: z.preprocess(
    (val) => (val === 'false' ? false : val === 'true' ? true : val),
    z.boolean().optional()
  )
});

const updateUserSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  name: z.string().min(1).max(100).optional(),
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT', 'PARENT']).optional(),
  phone: z.string().min(1).max(30).nullable().optional(),
  isActive: z.boolean().optional()
});

const mapUser = (user: {
  id: string;
  email: string;
  name: string;
  role: UserSummary['role'];
  phone: string | null;
  isActive: boolean;
  createdAt: Date;
}): UserSummary => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  phone: user.phone,
  isActive: user.isActive,
  createdAt: user.createdAt.toISOString()
});

router.use(authenticate, requireRole('ADMIN'));

router.post('/', async (req, res, next) => {
  try {
    const body = createUserSchema.parse(req.body) as CreateUserRequest;
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase(),
        passwordHash: await hashPassword(body.password),
        name: body.name,
        role: body.role,
        phone: body.phone
      }
    });

    const response: ApiResponse<UserSummary> = {
      success: true,
      data: mapUser(user)
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const query = listUsersQuerySchema.parse(req.query);
    const users = await prisma.user.findMany({
      where: {
        role: query.role,
        isActive: query.isActive ?? true
      },
      orderBy: { createdAt: 'desc' }
    });

    const response: ApiResponse<UserSummary[]> = {
      success: true,
      data: users.map(mapUser)
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

router.get('/:userId', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.userId }
    });

    if (!user) {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: '사용자를 찾을 수 없습니다'
        }
      } satisfies ApiResponse);
      return;
    }

    res.json({
      success: true,
      data: mapUser(user)
    } satisfies ApiResponse<UserSummary>);
  } catch (error) {
    next(error);
  }
});

router.patch('/:userId', async (req, res, next) => {
  try {
    const body = updateUserSchema.parse(req.body);

    if (body.isActive === false && req.user?.id === req.params.userId) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_OPERATION',
          message: '자기 자신의 계정은 비활성화할 수 없습니다'
        }
      } satisfies ApiResponse);
      return;
    }

    const user = await prisma.user.update({
      where: { id: req.params.userId },
      data: {
        email: body.email?.toLowerCase(),
        passwordHash: body.password ? await hashPassword(body.password) : undefined,
        name: body.name,
        role: body.role,
        phone: body.phone,
        isActive: body.isActive
      }
    });

    res.json({
      success: true,
      data: mapUser(user)
    } satisfies ApiResponse<UserSummary>);
  } catch (error) {
    next(error);
  }
});

// 사용자 비활성화 (soft delete)
router.delete('/:userId', requireRole('ADMIN'), async (req, res, next) => {
  try {
    if (req.user?.id === req.params.userId) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_OPERATION',
          message: '자기 자신의 계정은 비활성화할 수 없습니다'
        }
      } satisfies ApiResponse);
      return;
    }

    await prisma.user.update({
      where: { id: req.params.userId },
      data: { isActive: false }
    });
    res.json({ success: true, data: { deactivated: true } } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

export default router;
