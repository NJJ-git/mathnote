import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthUser, UserRole } from '../contracts';
import { env } from '../config/env';
import { prisma } from '../prisma';
import { AppError } from '../utils/errors';

interface TokenPayload extends jwt.JwtPayload {
  sub: string;
  role?: UserRole;
}

export interface AuthenticatedUser extends AuthUser {
  studentId?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

export const authenticate: RequestHandler = async (req, _res, next): Promise<void> => {
  try {
    const header = req.headers.authorization;

    if (!header?.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', '인증이 필요합니다');
    }

    const token = header.slice(7);
    const payload = jwt.verify(token, env.JWT_SECRET) as TokenPayload;

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        studentProfile: {
          select: { id: true }
        }
      }
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'UNAUTHORIZED', '인증이 필요합니다');
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      studentId: user.studentProfile?.id ?? null
    };

    next();
  } catch (error) {
    next(
      error instanceof AppError
        ? error
        : new AppError(401, 'UNAUTHORIZED', '인증이 필요합니다')
    );
  }
};
