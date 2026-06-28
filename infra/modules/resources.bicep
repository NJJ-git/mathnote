targetScope = 'resourceGroup'

param location string = resourceGroup().location
param tags object = {}
param resourceSuffix string

@secure()
param postgresAdminPassword string

@secure()
param githubToken string = ''

// ── 이름 변수 ──────────────────────────────────────────────────
var prefix          = 'mathnote'
var caeEnvName      = 'cae-${prefix}-${resourceSuffix}'
var backendAppName  = 'ca-backend-${prefix}-${resourceSuffix}'
var frontendAppName = 'ca-frontend-${prefix}-${resourceSuffix}'
var lawName         = 'law-${prefix}-${resourceSuffix}'
var appiName        = 'appi-${prefix}-${resourceSuffix}'
var kvName          = 'kv-${prefix}-${resourceSuffix}'
var acrName         = 'acr${replace(prefix, '-', '')}${resourceSuffix}'   // 하이픈 불가
var pgServerName    = 'psql-${prefix}-${resourceSuffix}'
var pgDbName        = 'mathnote'
var pgAdminUser     = 'mathnote_admin'

// 결정론적 JWT 시크릿 (39자 ≥ 32자 요구사항)
var jwtSecret        = '${take(uniqueString(resourceGroup().id, 'jwt-a'), 13)}${take(uniqueString(resourceGroup().id, 'jwt-b'), 13)}${take(uniqueString(resourceGroup().id, 'jwt-c'), 13)}'
var jwtRefreshSecret = '${take(uniqueString(resourceGroup().id, 'ref-a'), 13)}${take(uniqueString(resourceGroup().id, 'ref-b'), 13)}${take(uniqueString(resourceGroup().id, 'ref-c'), 13)}'
var dbUrl            = 'postgresql://${pgAdminUser}:${postgresAdminPassword}@${pgServerName}.postgres.database.azure.com:5432/${pgDbName}?sslmode=require'

// ── 1. Log Analytics ──────────────────────────────────────────
resource law 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: lawName
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

// ── 2. Application Insights ───────────────────────────────────
resource appi 'Microsoft.Insights/components@2020-02-02' = {
  name: appiName
  location: location
  kind: 'web'
  tags: tags
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: law.id
  }
}

// ── 3. ACR ────────────────────────────────────────────────────
resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: acrName
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: {
    adminUserEnabled: false
    publicNetworkAccess: 'Enabled'
  }
}

// ── 4. Key Vault ──────────────────────────────────────────────
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: kvName
  location: location
  tags: tags
  properties: {
    sku: { family: 'A', name: 'standard' }
    tenantId: subscription().tenantId
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
  }
}

resource secretDbUrl 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'database-url'
  properties: { value: dbUrl }
}

resource secretJwt 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'jwt-secret'
  properties: { value: jwtSecret }
}

resource secretJwtRefresh 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'jwt-refresh-secret'
  properties: { value: jwtRefreshSecret }
}

// github-token은 배포 후 Key Vault에서 수동 설정:
// az keyvault secret set --vault-name <kv-name> --name github-token --value <token>
resource secretGithubToken 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = if (!empty(githubToken)) {
  parent: kv
  name: 'github-token'
  properties: { value: githubToken }
}

// ── 5. Container Apps Environment ─────────────────────────────
resource cae 'Microsoft.App/managedEnvironments@2023-05-01' = {
  name: caeEnvName
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: law.properties.customerId
        sharedKey: law.listKeys().primarySharedKey
      }
    }
  }
}

// URL 계산 (환경 defaultDomain 사용)
var backendUrl  = 'https://${backendAppName}.${cae.properties.defaultDomain}'
var frontendUrl = 'https://${frontendAppName}.${cae.properties.defaultDomain}'

// ── 6. Container App — Backend ─────────────────────────────────
resource backendApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: backendAppName
  location: location
  tags: union(tags, { 'azd-service-name': 'backend' })
  identity: { type: 'SystemAssigned' }
  properties: {
    environmentId: cae.id
    configuration: {
      registries: [
        { server: acr.properties.loginServer, identity: 'system' }
      ]
      ingress: {
        external: true
        targetPort: 8080
        transport: 'auto'
      }
      secrets: concat(
        [
          { name: 'database-url',       value: dbUrl }
          { name: 'jwt-secret',         value: jwtSecret }
          { name: 'jwt-refresh-secret', value: jwtRefreshSecret }
        ],
        !empty(githubToken) ? [{ name: 'github-token', value: githubToken }] : []
      )
    }
    template: {
      containers: [
        {
          name: 'backend'
          image: 'mcr.microsoft.com/azuredocs/containerapps-helloworld:latest'
          env: concat(
            [
              { name: 'NODE_ENV',                               value: 'production' }
              { name: 'PORT',                                   value: '8080' }
              { name: 'DATABASE_URL',                           secretRef: 'database-url' }
              { name: 'JWT_SECRET',                             secretRef: 'jwt-secret' }
              { name: 'JWT_REFRESH_SECRET',                     secretRef: 'jwt-refresh-secret' }
              { name: 'CORS_ORIGIN',                            value: frontendUrl }
              { name: 'ACCESS_TOKEN_EXPIRES_IN',                value: '15m' }
              { name: 'REFRESH_TOKEN_EXPIRES_IN',               value: '7d' }
              { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING',  value: appi.properties.ConnectionString }
            ],
            !empty(githubToken) ? [{ name: 'GITHUB_TOKEN', secretRef: 'github-token' }] : []
          )
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
        }
      ]
      scale: { minReplicas: 0, maxReplicas: 3 }
    }
  }
}

// ── 7. Container App — Frontend ────────────────────────────────
resource frontendApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: frontendAppName
  location: location
  tags: union(tags, { 'azd-service-name': 'frontend' })
  identity: { type: 'SystemAssigned' }
  properties: {
    environmentId: cae.id
    configuration: {
      registries: [
        { server: acr.properties.loginServer, identity: 'system' }
      ]
      ingress: {
        external: true
        targetPort: 8080
        transport: 'auto'
      }
    }
    template: {
      containers: [
        {
          name: 'frontend'
          image: 'mcr.microsoft.com/azuredocs/containerapps-helloworld:latest'
          env: [
            { name: 'NODE_ENV',              value: 'production' }
            { name: 'PORT',                  value: '8080' }
            { name: 'NEXT_PUBLIC_API_URL',   value: backendUrl }
            { name: 'NEXT_TELEMETRY_DISABLED', value: '1' }
            { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appi.properties.ConnectionString }
          ]
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
        }
      ]
      scale: { minReplicas: 0, maxReplicas: 3 }
    }
  }
}

// ── 8. PostgreSQL Flexible Server ─────────────────────────────
resource pgServer 'Microsoft.DBforPostgreSQL/flexibleServers@2023-12-01-preview' = {
  name: pgServerName
  location: location
  tags: tags
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    administratorLogin: pgAdminUser
    administratorLoginPassword: postgresAdminPassword
    version: '16'
    storage: { storageSizeGB: 32 }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    highAvailability: { mode: 'Disabled' }
    authConfig: {
      activeDirectoryAuth: 'Disabled'
      passwordAuth: 'Enabled'
    }
  }
}

resource pgFirewallAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2023-12-01-preview' = {
  parent: pgServer
  name: 'allow-azure-services'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

resource pgDatabase 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2023-12-01-preview' = {
  parent: pgServer
  name: pgDbName
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

// ── 9. RBAC — Backend, Frontend → Key Vault Secrets User ─────
var kvSecretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6'

resource backendKvRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, backendApp.id, kvSecretsUserRoleId)
  scope: kv
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsUserRoleId)
    principalId: backendApp.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

resource frontendKvRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, frontendApp.id, kvSecretsUserRoleId)
  scope: kv
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsUserRoleId)
    principalId: frontendApp.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

// ── 출력 ──────────────────────────────────────────────────────
output keyVaultName       string = kv.name
output acrName            string = acr.name
output acrEndpoint        string = acr.properties.loginServer
output postgresHost       string = pgServer.properties.fullyQualifiedDomainName
output postgresServerName string = pgServer.name
output backendUrl         string = backendUrl
output frontendUrl        string = frontendUrl
output backendPrincipalId  string = backendApp.identity.principalId
output frontendPrincipalId string = frontendApp.identity.principalId
