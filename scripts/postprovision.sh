#!/usr/bin/env sh
# postprovision.sh — DB 마이그레이션 + Admin 시드 (Linux/macOS)
set -e

echo "=== postprovision 시작 ==="

PG_HOST=$(azd env get-value AZURE_POSTGRESQL_HOST)
PG_PASSWORD=$(azd env get-value AZURE_POSTGRESQL_PASSWORD)
RG_NAME=$(azd env get-value AZURE_RESOURCE_GROUP)
PG_SERVER=$(azd env get-value AZURE_POSTGRESQL_SERVER_NAME)
ADMIN_EMAIL=$(azd env get-value SEED_ADMIN_EMAIL 2>/dev/null || echo "")
ADMIN_PW=$(azd env get-value SEED_ADMIN_PASSWORD 2>/dev/null || echo "")

export DATABASE_URL="postgresql://mathnote_admin:${PG_PASSWORD}@${PG_HOST}:5432/mathnote?sslmode=require"

CURRENT_IP=$(curl -s https://api.ipify.org)
echo "PostgreSQL 방화벽 규칙 추가: $CURRENT_IP"
az postgres flexible-server firewall-rule create \
  --resource-group "$RG_NAME" \
  --name "$PG_SERVER" \
  --rule-name "deploy-local-temp" \
  --start-ip-address "$CURRENT_IP" \
  --end-ip-address "$CURRENT_IP" \
  --output none

echo "방화벽 반영 대기 (20초)..."
sleep 20

cd backend
npm install --omit=dev --silent
npx prisma generate --silent
npx prisma migrate deploy

if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PW" ]; then
  echo "Admin 계정 생성: $ADMIN_EMAIL"
  NODE_ENV=production SEED_ADMIN_EMAIL="$ADMIN_EMAIL" SEED_ADMIN_PASSWORD="$ADMIN_PW" \
    npx ts-node --project tsconfig.json prisma/seed.ts
fi
cd ..

az postgres flexible-server firewall-rule delete \
  --resource-group "$RG_NAME" \
  --name "$PG_SERVER" \
  --rule-name "deploy-local-temp" \
  --yes --output none 2>/dev/null || true

echo "=== postprovision 완료 ==="
