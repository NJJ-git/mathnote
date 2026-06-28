targetScope = 'subscription'

@minLength(1)
@maxLength(64)
@description('환경 이름 (예: prod)')
param environmentName string

@minLength(1)
@description('배포 리전')
param location string

@secure()
@description('PostgreSQL 관리자 비밀번호')
param postgresAdminPassword string

@secure()
@description('GitHub PAT — Copilot 요약 기능용')
param githubToken string = ''

var resourceSuffix = take(uniqueString(subscription().id, environmentName, location), 6)
var tags = { 'azd-env-name': environmentName }

resource rg 'Microsoft.Resources/resourceGroups@2023-07-01' = {
  name: 'rg-${environmentName}'
  location: location
  tags: tags
}

// Phase 1: 모든 리소스 배포 (ACR pull role 제외)
module resources './modules/resources.bicep' = {
  name: 'resources'
  scope: rg
  params: {
    location: location
    tags: tags
    resourceSuffix: resourceSuffix
    postgresAdminPassword: postgresAdminPassword
    githubToken: githubToken
  }
}

// Phase 2: ACR pull role (순환 종속성 방지를 위해 별도 모듈)
module backendAcrPull './modules/acr-pull-role.bicep' = {
  name: 'backendAcrPull'
  scope: rg
  params: {
    acrName: resources.outputs.acrName
    principalId: resources.outputs.backendPrincipalId
  }
}

module frontendAcrPull './modules/acr-pull-role.bicep' = {
  name: 'frontendAcrPull'
  scope: rg
  params: {
    acrName: resources.outputs.acrName
    principalId: resources.outputs.frontendPrincipalId
  }
}

// ── 출력 (azd 환경변수로 저장됨) ─────────────────────────────────
output AZURE_RESOURCE_GROUP              string = rg.name
output AZURE_KEY_VAULT_NAME              string = resources.outputs.keyVaultName
output AZURE_CONTAINER_REGISTRY_ENDPOINT string = resources.outputs.acrEndpoint
output AZURE_POSTGRESQL_HOST             string = resources.outputs.postgresHost
output AZURE_POSTGRESQL_SERVER_NAME      string = resources.outputs.postgresServerName
output BACKEND_URL                       string = resources.outputs.backendUrl
output FRONTEND_URL                      string = resources.outputs.frontendUrl

