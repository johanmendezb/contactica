param location string
param prefix string
param tags object = {}
param administratorLogin string = 'pgadmin'
@secure()
param administratorPassword string // supplied by the provider at deploy time, never committed
param skuName string = 'Standard_D2ds_v5'
param skuTier string = 'GeneralPurpose'
param storageSizeGB int = 128
@description('Standby zone; primary zone is 1.')
param standbyZone string = '2'

resource pg 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: 'psql-${prefix}'
  location: location
  tags: tags
  sku: { name: skuName, tier: skuTier }
  properties: {
    version: '16'
    administratorLogin: administratorLogin
    administratorLoginPassword: administratorPassword
    storage: { storageSizeGB: storageSizeGB, autoGrow: 'Enabled' }
    backup: { backupRetentionDays: 14, geoRedundantBackup: 'Disabled' }
    availabilityZone: '1'
    highAvailability: { mode: 'ZoneRedundant', standbyAvailabilityZone: standbyZone }
    // TODO: delegated subnet + private DNS zone (network.delegatedSubnetResourceId) per provider network standard
    authConfig: { activeDirectoryAuth: 'Enabled', passwordAuth: 'Enabled' }
  }
}

// Two databases, two owners (ADR-0005): Directus owns content, Flyway owns leads.
resource content 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: pg
  name: 'content'
  properties: { charset: 'UTF8', collation: 'en_US.utf8' }
}

resource leads 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: pg
  name: 'leads'
  properties: { charset: 'UTF8', collation: 'en_US.utf8' }
}

output fqdn string = pg.properties.fullyQualifiedDomainName
output id string = pg.id
