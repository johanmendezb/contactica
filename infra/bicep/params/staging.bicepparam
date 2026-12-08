using '../main.bicep'

param environment = 'staging'
param wafMode = 'Detection' // move to Prevention only in a separate reviewed change after Detection logs are read
param wordpressHost = 'wordpress-origin.staging.example.invalid' // TODO: provider origin
param aksHost = 'aks-gateway.staging.example.invalid'            // TODO: Gateway public FQDN
param siteHost = 'staging.example.invalid' // TODO: client hostname
// postgresAdminPassword is passed at deploy time: --parameters postgresAdminPassword=$(provider secret store)
param postgresAdminPassword = readEnvironmentVariable('POSTGRES_ADMIN_PASSWORD', 'placeholder-not-a-secret')
