// acr-pull-role.bicep
// Container App의 Managed Identity에 AcrPull 역할 부여
// (순환 종속성 방지를 위해 별도 모듈로 분리)
param acrName string
param principalId string

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = {
  name: acrName
}

resource acrPullRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, principalId, 'acrpull')
  scope: acr
  properties: {
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      '7f951dda-4ed3-4680-a7ca-43fe172d538d'  // AcrPull
    )
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}
