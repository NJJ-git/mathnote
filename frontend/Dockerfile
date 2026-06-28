# ── Stage 1: Build ───────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /repo

ENV NEXT_TELEMETRY_DISABLED=1

# 빌드 시점에 API URL 주입 (NEXT_PUBLIC_* 은 빌드 시 번들링됨)
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

# shared types 먼저 복사 (@shared/types 경로 별칭 대응)
COPY shared/ ./shared/

# 의존성 캐시 레이어
COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci --include=dev

# 소스 복사 및 Next.js 빌드
COPY frontend/ ./frontend/
RUN cd frontend && npm run build

# ── Stage 2: Production ───────────────────────────────────────
FROM node:20-alpine
WORKDIR /app/frontend

# standalone 빌드 결과물 복사
COPY --from=builder /repo/frontend/.next/standalone ./
COPY --from=builder /repo/frontend/.next/static ./.next/static
COPY --from=builder /repo/frontend/public ./public

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.js"]
