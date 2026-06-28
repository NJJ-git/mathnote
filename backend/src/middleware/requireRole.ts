import type { RequestHandler } from 'express';
import type { UserRole } from '../contracts';
import { AppError } from '../utils/errors';

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', '권한이 없습니다'));
      return;
    }

    next();
  };
