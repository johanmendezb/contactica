param location string
param prefix string
param tags object = {}
@description('Public URL used by the availability test (TODO: client hostname).')
param availabilityUrl string

resource law 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-${prefix}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30 // TODO: provider standard
  }
}

resource appi 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-${prefix}'
  location: location
  kind: 'web'
  tags: tags
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: law.id
  }
}

// Standard (URL) availability test from several regions: an external view of the edge.
resource availability 'Microsoft.Insights/webtests@2022-06-15' = {
  name: 'avail-${prefix}-home'
  location: location
  tags: union(tags, { 'hidden-link:${appi.id}': 'Resource' })
  properties: {
    SyntheticMonitorId: 'avail-${prefix}-home'
    Name: 'Home page'
    Enabled: true
    Frequency: 300
    Timeout: 30
    Kind: 'standard'
    RetryEnabled: true
    Locations: [
      { Id: 'emea-nl-ams-azr' }
      { Id: 'emea-gb-db3-azr' }
      { Id: 'us-va-ash-azr' }
    ]
    Request: {
      RequestUrl: availabilityUrl
      HttpVerb: 'GET'
    }
    ValidationRules: {
      ExpectedHttpStatusCode: 200
      SSLCheck: true
      SSLCertRemainingLifetimeCheck: 7
    }
  }
}

output logAnalyticsId string = law.id
output appInsightsId string = appi.id
