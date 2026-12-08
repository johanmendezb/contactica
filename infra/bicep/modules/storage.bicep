param location string
param prefix string
param tags object = {}

var accountName = toLower(replace('st${prefix}', '-', ''))

resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take(accountName, 24)
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: 'Standard_ZRS' }
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
  }
}

resource blob 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: sa
  name: 'default'
  properties: {
    deleteRetentionPolicy: { enabled: true, days: 14 }
  }
}

// Directus assets (media), served through the app or Front Door, never publicly listable.
resource media 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blob
  name: 'media'
  properties: { publicAccess: 'None' }
}

// Static fallback: pre-rendered pages of the critical routes, uploaded by the release process.
// The static website feature (index document) is enabled by a data-plane call or a deployment
// script because it has no ARM resource. TODO: provider standard (for example az storage blob service-properties update --static-website).
resource fallback 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blob
  name: 'static-fallback'
  properties: { publicAccess: 'None' }
}

output accountName string = sa.name
output staticWebsiteHost string = replace(replace(sa.properties.primaryEndpoints.web, 'https://', ''), '/', '')
