param prefix string
param tags object = {}
@description('Hostname of the WordPress origin (coexistence, ADR-0004).')
param wordpressHost string
@description('Hostname of the AKS Gateway (public IP FQDN).')
param aksHost string
@description('Static website host of the fallback storage account.')
param staticFallbackHost string
@description('Custom domain host name for the main site.')
param siteHost string
@allowed([ 'Detection', 'Prevention' ])
param wafMode string = 'Detection' // new WAF changes start in Detection (edge governance)
param logAnalyticsId string

resource profile 'Microsoft.Cdn/profiles@2024-02-01' = {
  name: 'afd-${prefix}'
  location: 'global'
  tags: tags
  sku: { name: 'Premium_AzureFrontDoor' } // Premium for managed DRS and private link origins; TODO provider standard
}

resource endpoint 'Microsoft.Cdn/profiles/afdEndpoints@2024-02-01' = {
  parent: profile
  name: 'ep-${prefix}'
  location: 'global'
  properties: { enabledState: 'Enabled' }
}

// Origin group 1: WordPress (legacy, still serves unmigrated routes)
resource ogWp 'Microsoft.Cdn/profiles/originGroups@2024-02-01' = {
  parent: profile
  name: 'og-wordpress'
  properties: {
    loadBalancingSettings: { sampleSize: 4, successfulSamplesRequired: 3, additionalLatencyInMilliseconds: 50 }
    healthProbeSettings: { probePath: '/', probeRequestType: 'HEAD', probeProtocol: 'Https', probeIntervalInSeconds: 60 }
  }
}
resource oWp 'Microsoft.Cdn/profiles/originGroups/origins@2024-02-01' = {
  parent: ogWp
  name: 'wordpress'
  properties: {
    hostName: wordpressHost
    originHostHeader: wordpressHost
    httpsPort: 443
    priority: 1
    weight: 1000
  }
}

// Origin group 2: AKS (new platform) with the static fallback as a lower priority origin
resource ogAks 'Microsoft.Cdn/profiles/originGroups@2024-02-01' = {
  parent: profile
  name: 'og-aks'
  properties: {
    loadBalancingSettings: { sampleSize: 4, successfulSamplesRequired: 3, additionalLatencyInMilliseconds: 50 }
    healthProbeSettings: { probePath: '/api/health', probeRequestType: 'GET', probeProtocol: 'Https', probeIntervalInSeconds: 30 }
  }
}
resource oAks 'Microsoft.Cdn/profiles/originGroups/origins@2024-02-01' = {
  parent: ogAks
  name: 'aks'
  properties: {
    hostName: aksHost
    originHostHeader: siteHost
    httpsPort: 443
    priority: 1
    weight: 1000
  }
}
resource oStatic 'Microsoft.Cdn/profiles/originGroups/origins@2024-02-01' = {
  parent: ogAks
  name: 'static-fallback'
  properties: {
    hostName: staticFallbackHost
    originHostHeader: staticFallbackHost
    httpsPort: 443
    priority: 5 // only used when the AKS origin fails its probes
    weight: 1000
  }
}

// Routes. Example: the migrated slice goes to AKS, everything else stays on WordPress.
// Moving a slice is a change to patternsToMatch only (strangler fig, route flip is the rollback).
resource routeSlice 'Microsoft.Cdn/profiles/afdEndpoints/routes@2024-02-01' = {
  parent: endpoint
  name: 'route-migrated-slice'
  dependsOn: [ oAks, oStatic ]
  properties: {
    originGroup: { id: ogAks.id }
    patternsToMatch: [ '/productos/*', '/blog/*', '/_next/*', '/api/leads' ] // TODO: per migrated slice
    supportedProtocols: [ 'Https' ]
    httpsRedirect: 'Enabled'
    forwardingProtocol: 'HttpsOnly'
    linkToDefaultDomain: 'Enabled'
  }
}
resource routeDefault 'Microsoft.Cdn/profiles/afdEndpoints/routes@2024-02-01' = {
  parent: endpoint
  name: 'route-default-wordpress'
  dependsOn: [ oWp ]
  properties: {
    originGroup: { id: ogWp.id }
    patternsToMatch: [ '/*' ]
    supportedProtocols: [ 'Https' ]
    httpsRedirect: 'Enabled'
    forwardingProtocol: 'HttpsOnly'
    linkToDefaultDomain: 'Enabled'
  }
}

resource waf 'Microsoft.Network/FrontDoorWebApplicationFirewallPolicies@2024-02-01' = {
  name: 'waf${replace(prefix, '-', '')}'
  location: 'global'
  tags: tags
  sku: { name: 'Premium_AzureFrontDoor' }
  properties: {
    policySettings: { enabledState: 'Enabled', mode: wafMode, requestBodyCheck: 'Enabled' }
    managedRules: {
      managedRuleSets: [
        { ruleSetType: 'Microsoft_DefaultRuleSet', ruleSetVersion: '2.1', ruleSetAction: 'Block' } // TODO: confirm version at apply time
        { ruleSetType: 'Microsoft_BotManagerRuleSet', ruleSetVersion: '1.1' }
      ]
    }
    // Custom rules (rate limit on /api/leads, geo rules) are added here, each as its own reviewed change.
  }
}

resource secPolicy 'Microsoft.Cdn/profiles/securityPolicies@2024-02-01' = {
  parent: profile
  name: 'sec-${prefix}'
  properties: {
    parameters: {
      type: 'WebApplicationFirewall'
      wafPolicy: { id: waf.id }
      associations: [
        {
          domains: [ { id: endpoint.id } ]
          patternsToMatch: [ '/*' ]
        }
      ]
    }
  }
}

// WAF and access logs go to the shared workspace so we can diagnose blocks without server access.
resource diag 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-log-analytics'
  scope: profile
  properties: {
    workspaceId: logAnalyticsId
    logs: [
      { category: 'FrontDoorWebApplicationFirewallLog', enabled: true }
      { category: 'FrontDoorAccessLog', enabled: true }
      { category: 'FrontDoorHealthProbeLog', enabled: true }
    ]
  }
}

output endpointHost string = endpoint.properties.hostName
output profileName string = profile.name
