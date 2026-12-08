param location string
param prefix string
param tags object = {}

// Azure Cache for Redis Premium is zone-redundant with zones set.
// TODO: provider standard may prefer Azure Managed Redis (Microsoft.Cache/redisEnterprise); re-check at apply time.
resource redis 'Microsoft.Cache/redis@2024-03-01' = {
  name: 'redis-${prefix}'
  location: location
  tags: tags
  zones: [ '1', '2', '3' ]
  properties: {
    sku: { name: 'Premium', family: 'P', capacity: 1 }
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
    publicNetworkAccess: 'Disabled' // TODO: private endpoint
    redisConfiguration: { 'maxmemory-policy': 'allkeys-lru' }
  }
}

output hostName string = redis.properties.hostName
output id string = redis.id
