import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import authRoutes from './routes/auth.routes';
import usersRoutes from './routes/users.routes';
import studentsRoutes from './routes/students.routes';
import classesRoutes from './routes/classes.routes';
import noticesRoutes from './routes/notices.routes';
import counselingRoutes from './routes/counseling-records.routes';
import { env } from './config/env';
import { AppError, isAppError, maskSensitive } from './utils/errors';
import type { ApiResponse } from './contracts';

const app = express();
const normalizeDetails = (details: Record<string, string[] | undefined>): Record<string, string[]> =>
  Object.fromEntries(
    Object.entries(details).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]))
  );

app.use(
  cors({
    origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false
  })
);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/classes', classesRoutes);
app.use('/api/notices', noticesRoutes);
app.use('/api/counseling-records', counselingRoutes);

app.use((_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', '요청한 리소스를 찾을 수 없습니다'));
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof ZodError) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: '입력값을 확인해주세요',
        details: normalizeDetails(error.flatten().fieldErrors)
      }
    };

    res.status(400).json(response);
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message: '중복된 데이터입니다'
      }
    } satisfies ApiResponse);
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: '요청한 리소스를 찾을 수 없습니다'
      }
    } satisfies ApiResponse);
    return;
  }

  const appError = isAppError(error)
    ? error
    : new AppError(500, 'INTERNAL_SERVER_ERROR', '서버 오류가 발생했습니다');

  console.error(
    'API error:',
    maskSensitive({
      code: appError.code,
      message: appError.message,
      stack: error instanceof Error ? error.stack : undefined
    })
  );

  res.status(appError.statusCode).json({
    success: false,
    error: {
      code: appError.code,
      message:
        appError.statusCode >= 500 ? '서버 오류가 발생했습니다' : appError.message,
      details: appError.details
    }
  } satisfies ApiResponse);
});

if (env.NODE_ENV !== 'test') {
  app.listen(Number(env.PORT), () => {
    console.log(`MathNote backend listening on port ${env.PORT}`);
  });
}

export default app;
