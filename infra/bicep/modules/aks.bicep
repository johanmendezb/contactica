param location string
param prefix string
param tags object = {}
param kubernetesVersion string = '1.32' // TODO: provider supported version
param logAnalyticsId string
param systemNodeCount int = 3
param userNodeMin int = 3
param userNodeMax int = 9
param vmSize string = 'Standard_D4ds_v5'

resource aks 'Microsoft.ContainerService/managedClusters@2024-09-01' = {
  name: 'aks-${prefix}'
  location: location
  tags: tags
  identity: { type: 'SystemAssigned' }
  sku: { name: 'Base', tier: 'Standard' } // Standard tier carries the uptime SLA
  properties: {
    kubernetesVersion: kubernetesVersion
    dnsPrefix: 'aks-${prefix}'
    enableRBAC: true
    disableLocalAccounts: true
    aadProfile: { managed: true, enableAzureRBAC: true }
    oidcIssuerProfile: { enabled: true }
    securityProfile: {
      workloadIdentity: { enabled: true }
    }
    agentPoolProfiles: [
      {
        name: 'system'
        mode: 'System'
        vmSize: vmSize
        count: systemNodeCount
        availabilityZones: [ '1', '2', '3' ]
        osType: 'Linux'
        type: 'VirtualMachineScaleSets'
        enableAutoScaling: false
        nodeTaints: [ 'CriticalAddonsOnly=true:NoSchedule' ]
      }
      {
        name: 'user'
        mode: 'User'
        vmSize: vmSize
        count: userNodeMin
        minCount: userNodeMin
        maxCount: userNodeMax
        enableAutoScaling: true
        availabilityZones: [ '1', '2', '3' ]
        osType: 'Linux'
        type: 'VirtualMachineScaleSets'
      }
    ]
    networkProfile: {
      networkPlugin: 'azure'
      networkPluginMode: 'overlay'
      networkPolicy: 'cilium' // NetworkPolicies in infra/k8s need an enforcing plugin
      networkDataplane: 'cilium'
      loadBalancerSku: 'standard'
      // TODO: provider VNet integration (vnetSubnetID) and private cluster decision
    }
    addonProfiles: {
      omsagent: {
        enabled: true
        config: { logAnalyticsWorkspaceResourceID: logAnalyticsId }
      }
      azureKeyvaultSecretsProvider: {
        enabled: true
        config: { enableSecretRotation: 'true' }
      }
    }
    autoUpgradeProfile: { upgradeChannel: 'patch', nodeOSUpgradeChannel: 'NodeImage' }
  }
}

output oidcIssuerUrl string = aks.properties.oidcIssuerProfile.issuerURL
output name string = aks.name
