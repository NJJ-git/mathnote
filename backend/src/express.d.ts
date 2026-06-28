import type { AuthUser } from './contracts';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser & { studentId?: string | null };
    }
  }
}

export {};
