# ── Stage 1: Build ───────────────────────────────────────────
FROM node:20-slim AS builder
WORKDIR /repo

# shared types 먼저 복사 (backend tsconfig rootDir: ".." 대응)
COPY shared/ ./shared/

# 의존성 캐시 레이어
COPY backend/package*.json ./backend/
RUN cd backend && npm ci --include=dev

# Prisma client 생성
COPY backend/prisma/ ./backend/prisma/
RUN cd backend && npx prisma generate

# 소스 복사 및 TypeScript 컴파일
COPY backend/src/ ./backend/src/
COPY backend/tsconfig.json ./backend/
RUN cd backend && npm run build

# ── Stage 2: Production ───────────────────────────────────────
FROM node:20-slim
WORKDIR /app/backend

# Prisma 엔진용 OpenSSL + curl (health check용)
RUN apt-get update -qq && apt-get install -y --no-install-recommends openssl curl && rm -rf /var/lib/apt/lists/*

# 빌드 결과물 복사
COPY --from=builder /repo/backend/dist ./dist
COPY --from=builder /repo/backend/node_modules ./node_modules
COPY --from=builder /repo/backend/package.json ./package.json
COPY --from=builder /repo/backend/prisma ./prisma

# 비 root 사용자로 실행
RUN groupadd -r appgroup && useradd -r -g appgroup appuser
USER appuser

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD curl -sf http://localhost:8080/api/health || exit 1

CMD ["node", "dist/backend/src/index.js"]
