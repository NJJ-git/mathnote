import crypto from 'crypto';
import { type JwtPayload, type SignOptions, sign, verify } from 'jsonwebtoken';
import type { AuthUser, LoginResponse } from '../contracts';
import { env } from '../config/env';
import { prisma } from '../prisma';
import { verifyPassword } from '../utils/password';
import { AppError } from '../utils/errors';

interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: AuthUser['role'];
  studentId?: string | null;
}

interface RefreshTokenPayload extends JwtPayload {
  sub: string;
}

export interface AuthTokensResult extends LoginResponse {
  refreshToken: string;
}

const INVALID_LOGIN_MESSAGE = '이메일 또는 비밀번호가 올바르지 않습니다';
const accessTokenExpiresIn = env.ACCESS_TOKEN_EXPIRES_IN as SignOptions['expiresIn'];
const refreshTokenExpiresIn = env.REFRESH_TOKEN_EXPIRES_IN as SignOptions['expiresIn'];

const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

const getExpiryDate = (token: string): Date => {
  const decoded = verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;

  if (!decoded.exp) {
    throw new AppError(500, 'TOKEN_ERROR', '토큰 만료 시간을 계산할 수 없습니다');
  }

  return new Date(decoded.exp * 1000);
};

export const getRefreshTokenMaxAgeMs = (): number => {
  const probe = sign({ sub: 'probe' }, env.JWT_REFRESH_SECRET, {
    expiresIn: refreshTokenExpiresIn
  });

  return getExpiryDate(probe).getTime() - Date.now();
};

const buildAccessToken = (payload: AccessTokenPayload): string =>
  sign(payload, env.JWT_SECRET, { expiresIn: accessTokenExpiresIn });

const buildRefreshToken = (userId: string): string =>
  sign({ sub: userId }, env.JWT_REFRESH_SECRET, {
    expiresIn: refreshTokenExpiresIn
  });

const toAuthUser = (user: {
  id: string;
  email: string;
  name: string;
  role: AuthUser['role'];
}): AuthUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role
});

const issueTokenPair = async (user: {
  id: string;
  email: string;
  name: string;
  role: AuthUser['role'];
  studentProfile?: { id: string } | null;
}): Promise<AuthTokensResult> => {
  const accessToken = buildAccessToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    studentId: user.studentProfile?.id ?? null
  });
  const refreshToken = buildRefreshToken(user.id);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: getExpiryDate(refreshToken)
    }
  });

  return {
    accessToken,
    refreshToken,
    user: toAuthUser(user)
  };
};

export const login = async (email: string, password: string): Promise<AuthTokensResult> => {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      studentProfile: {
        select: { id: true }
      }
    }
  });

  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', INVALID_LOGIN_MESSAGE);
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', INVALID_LOGIN_MESSAGE);
  }

  return issueTokenPair(user);
};

export const refresh = async (refreshToken: string): Promise<AuthTokensResult> => {
  let payload: RefreshTokenPayload;

  try {
    payload = verify(refreshToken, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', '유효하지 않은 리프레시 토큰입니다');
  }

  const tokenHash = hashToken(refreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          studentProfile: {
            select: { id: true }
          }
        }
      }
    }
  });

  if (
    !existing ||
    existing.userId !== payload.sub ||
    existing.revokedAt ||
    existing.expiresAt.getTime() <= Date.now() ||
    !existing.user.isActive
  ) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', '유효하지 않은 리프레시 토큰입니다');
  }

  const nextAccessToken = buildAccessToken({
    sub: existing.user.id,
    email: existing.user.email,
    name: existing.user.name,
    role: existing.user.role,
    studentId: existing.user.studentProfile?.id ?? null
  });
  const nextRefreshToken = buildRefreshToken(existing.user.id);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date()
      }
    }),
    prisma.refreshToken.create({
      data: {
        userId: existing.user.id,
        tokenHash: hashToken(nextRefreshToken),
        expiresAt: getExpiryDate(nextRefreshToken)
      }
    })
  ]);

  return {
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken,
    user: toAuthUser(existing.user)
  };
};

export const logout = async (refreshToken: string): Promise<void> => {
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });
};
