using '../main.bicep'

param environment = 'production'
param wafMode = 'Detection' // move to Prevention only in a separate reviewed change after Detection logs are read
param wordpressHost = 'wordpress-origin.production.example.invalid' // TODO: provider origin
param aksHost = 'aks-gateway.production.example.invalid'            // TODO: Gateway public FQDN
param siteHost = 'www.example.invalid' // TODO: client hostname
// postgresAdminPassword is passed at deploy time: --parameters postgresAdminPassword=$(provider secret store)
param postgresAdminPassword = readEnvironmentVariable('POSTGRES_ADMIN_PASSWORD', 'placeholder-not-a-secret')
