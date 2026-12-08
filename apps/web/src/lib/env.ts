/** Runtime configuration read lazily so tests and containers can change it per process. */
export const env = {
  directusUrl: () => (process.env.DIRECTUS_URL ?? 'http://localhost:8055').replace(/\/$/, ''),
  directusToken: () => process.env.DIRECTUS_TOKEN ?? '',
  siteId: () => process.env.SITE_ID ?? 'main',
  siteUrl: () => (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  siteEnv: () => process.env.SITE_ENV ?? 'development',
  isProduction: () => (process.env.SITE_ENV ?? 'development') === 'production',
  revalidateSecret: () => process.env.REVALIDATE_SECRET ?? '',
  previewSecret: () => process.env.PREVIEW_SECRET ?? '',
  leadsDatabaseUrl: () => process.env.LEADS_DATABASE_URL ?? '',
  redisUrl: () => process.env.REDIS_URL ?? '',
  /** Next sets this while `next build` runs; used to tolerate a CMS that is not reachable at image build time. */
  isBuildPhase: () => process.env.NEXT_PHASE === 'phase-production-build',
};
