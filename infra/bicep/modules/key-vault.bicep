param location string
param prefix string
param tags object = {}
param tenantId string = tenant().tenantId

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-${prefix}'
  location: location
  tags: tags
  properties: {
    tenantId: tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled' // TODO: private endpoint per provider network standard
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}

output name string = kv.name
output id string = kv.id
