import { Router, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { ApiResponse, LoginRequest, LoginResponse } from '../contracts';
import { authenticate } from '../middleware/auth';
import {
  getRefreshTokenMaxAgeMs,
  login,
  logout,
  refresh
} from '../services/auth.service';
import { AppError } from '../utils/errors';
import { env } from '../config/env';

const router = Router();
const refreshCookieName = 'refreshToken';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional()
});

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false
});

const refreshLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false
});

const setRefreshCookie = (res: Response, refreshToken: string): void => {
  res.cookie(refreshCookieName, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: getRefreshTokenMaxAgeMs()
  });
};

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body) as LoginRequest;
    const result = await login(body.email, body.password);
    setRefreshCookie(res, result.refreshToken);

    const response: ApiResponse<LoginResponse> = {
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user
      }
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

router.post('/refresh', refreshLimiter, async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);
    const refreshToken = body.refreshToken ?? req.cookies[refreshCookieName];

    if (!refreshToken) {
      throw new AppError(400, 'VALIDATION_ERROR', 'refreshToken이 필요합니다');
    }

    const result = await refresh(refreshToken);
    setRefreshCookie(res, result.refreshToken);

    const response: ApiResponse<LoginResponse> = {
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user
      }
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);
    const refreshToken = body.refreshToken ?? req.cookies[refreshCookieName];

    if (refreshToken) {
      await logout(refreshToken);
    }

    res.clearCookie(refreshCookieName, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/api/auth'
    });

    const response: ApiResponse = {
      success: true,
      data: { loggedOut: true }
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

router.get('/me', authenticate, (req, res) => {
  const { id, email, name, role } = req.user!;
  const response: ApiResponse = {
    success: true,
    data: {
      id,
      email,
      name,
      role
    }
  };

  res.json(response);
});

export default router;
