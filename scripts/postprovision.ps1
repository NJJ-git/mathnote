#!/usr/bin/env pwsh
# postprovision.ps1 — DB 마이그레이션 + Admin 시드
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Write-Host "=== postprovision 시작 ===" -ForegroundColor Cyan

# ── 1. azd 환경 변수 읽기 ────────────────────────────────────────
$pgHost      = (azd env get-value AZURE_POSTGRESQL_HOST 2>$null).Trim()
$pgPassword  = (azd env get-value AZURE_POSTGRESQL_PASSWORD 2>$null).Trim()
$rgName      = (azd env get-value AZURE_RESOURCE_GROUP 2>$null).Trim()
$pgServer    = (azd env get-value AZURE_POSTGRESQL_SERVER_NAME 2>$null).Trim()
$adminEmail  = (azd env get-value SEED_ADMIN_EMAIL 2>$null).Trim()
$adminPw     = (azd env get-value SEED_ADMIN_PASSWORD 2>$null).Trim()

if (-not $pgHost -or -not $pgPassword) {
  Write-Error "AZURE_POSTGRESQL_HOST 또는 AZURE_POSTGRESQL_PASSWORD 가 설정되지 않았습니다."
  exit 1
}

$env:DATABASE_URL = "postgresql://mathnote_admin:${pgPassword}@${pgHost}:5432/mathnote?sslmode=require"

# ── 2. 현재 IP를 PostgreSQL 방화벽에 임시 추가 ───────────────────
Write-Host "현재 공인 IP 확인 중..."
$currentIp = (Invoke-RestMethod "https://api.ipify.org").Trim()
Write-Host "  IP: $currentIp"

Write-Host "PostgreSQL 방화벽 규칙 추가..."
az postgres flexible-server firewall-rule create `
  --resource-group $rgName `
  --server-name $pgServer `
  --name "deploy-local-temp" `
  --start-ip-address $currentIp `
  --end-ip-address $currentIp `
  --output none

# 방화벽 반영 대기
Write-Host "방화벽 반영 대기 (30초)..."
Start-Sleep -Seconds 30

# ── 3. Prisma 마이그레이션 ─────────────────────────────────────
Write-Host "DB 마이그레이션 실행..." -ForegroundColor Green
Push-Location backend
try {
  # devDeps 포함 설치 (ts-node, @types/node 등 필요)
  npm ci 2>&1 | Out-Null
  npx prisma generate
  npx prisma migrate deploy

  # ── 4. Admin 시드 ─────────────────────────────────────────────
  if ($adminEmail -and $adminPw) {
    Write-Host "Admin 계정 생성 중: $adminEmail" -ForegroundColor Green
    $env:NODE_ENV            = 'production'
    $env:SEED_ADMIN_EMAIL    = $adminEmail
    $env:SEED_ADMIN_PASSWORD = $adminPw
    # --transpile-only: 타입 검사 생략, 빠른 실행
    npx ts-node --transpile-only --project tsconfig.json prisma/seed.ts
  } else {
    Write-Warning "SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD 가 없어 시드를 건너뜁니다."
  }
} finally {
  Pop-Location
}

# ── 5. 임시 방화벽 규칙 제거 ─────────────────────────────────────
Write-Host "임시 방화벽 규칙 제거..."
az postgres flexible-server firewall-rule delete `
  --resource-group $rgName `
  --server-name $pgServer `
  --name "deploy-local-temp" `
  --yes `
  --output none 2>$null

Write-Host "=== postprovision 완료 ===" -ForegroundColor Cyan
