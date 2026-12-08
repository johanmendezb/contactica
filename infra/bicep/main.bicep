targetScope = 'resourceGroup'

@description('Short environment name, for example staging or production.')
param environment string
param location string = resourceGroup().location
param tags object = { app: 'contactica', environment: environment }
@secure()
param postgresAdminPassword string
param wordpressHost string
param aksHost string
param siteHost string
@allowed([ 'Detection', 'Prevention' ])
param wafMode string = 'Detection'

var prefix = 'contactica-${environment}'

module monitor 'modules/monitor.bicep' = {
  name: 'monitor'
  params: { location: location, prefix: prefix, tags: tags, availabilityUrl: 'https://${siteHost}/' }
}

module keyVault 'modules/key-vault.bicep' = {
  name: 'key-vault'
  params: { location: location, prefix: prefix, tags: tags }
}

module storage 'modules/storage.bicep' = {
  name: 'storage'
  params: { location: location, prefix: prefix, tags: tags }
}

module postgres 'modules/postgres.bicep' = {
  name: 'postgres'
  params: { location: location, prefix: prefix, tags: tags, administratorPassword: postgresAdminPassword }
}

module redis 'modules/redis.bicep' = {
  name: 'redis'
  params: { location: location, prefix: prefix, tags: tags }
}

module aks 'modules/aks.bicep' = {
  name: 'aks'
  params: { location: location, prefix: prefix, tags: tags, logAnalyticsId: monitor.outputs.logAnalyticsId }
}

module edge 'modules/front-door-waf.bicep' = {
  name: 'front-door-waf'
  params: {
    prefix: prefix
    tags: tags
    wordpressHost: wordpressHost
    aksHost: aksHost
    siteHost: siteHost
    staticFallbackHost: storage.outputs.staticWebsiteHost
    wafMode: wafMode
    logAnalyticsId: monitor.outputs.logAnalyticsId
  }
}

output frontDoorEndpoint string = edge.outputs.endpointHost
output aksOidcIssuer string = aks.outputs.oidcIssuerUrl
output keyVaultName string = keyVault.outputs.name
output postgresFqdn string = postgres.outputs.fqdn
