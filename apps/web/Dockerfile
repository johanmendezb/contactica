# Build from the repository root:  docker build -f apps/web/Dockerfile -t contactica-web .
# One image per release, promoted unchanged through staging and production (pinned by digest).
# Build-time values (baked into the static pages): the public site URL used for canonical links, the GTM id
# (empty disables tags) and the release id (NEXT_DEPLOYMENT_ID) that separates the cache keys of blue and green.
# Runtime values (Directus, databases, Redis, secrets, SITE_ENV) are injected by Kubernetes.
# The CMS does not have to be reachable at build time: pages are then rendered on first request (ISR).

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/lead-contract/package.json packages/lead-contract/
COPY packages/feature-flags/package.json packages/feature-flags/
RUN pnpm install --frozen-lockfile --filter "@contactica/web..."

FROM deps AS build
ARG NEXT_PUBLIC_SITE_URL=https://www.example.invalid
ARG NEXT_PUBLIC_GTM_ID=
ARG NEXT_DEPLOYMENT_ID=local
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_GTM_ID=$NEXT_PUBLIC_GTM_ID \
    NEXT_DEPLOYMENT_ID=$NEXT_DEPLOYMENT_ID \
    NEXT_TELEMETRY_DISABLED=1
COPY tsconfig.base.json ./
COPY packages/lead-contract packages/lead-contract
COPY packages/feature-flags packages/feature-flags
COPY flags flags
COPY seo/redirect-map.csv seo/redirect-map.csv
COPY apps/web apps/web
RUN pnpm --filter @contactica/lead-contract build && pnpm --filter @contactica/feature-flags build && pnpm --filter @contactica/web exec next build

FROM node:22-alpine AS runtime
ARG NEXT_DEPLOYMENT_ID=local
# The same id at runtime keys the shared Redis cache per release (cache-handler.cjs).
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_DEPLOYMENT_ID=$NEXT_DEPLOYMENT_ID \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -g 10001 -S app && adduser -u 10001 -S app -G app
WORKDIR /app
COPY --from=build --chown=10001:10001 /repo/apps/web/.next/standalone ./
COPY --from=build --chown=10001:10001 /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=10001:10001 /repo/apps/web/public ./apps/web/public
# Flag registry (ADR-0014): read at runtime from /app/flags/flags.yaml (FLAGS_REGISTRY_PATH overrides).
COPY --from=build --chown=10001:10001 /repo/flags ./flags
# Writable cache directory (mounted as an emptyDir in Kubernetes, which runs with a read-only root filesystem).
RUN mkdir -p apps/web/.next/cache && chown -R 10001:10001 apps/web/.next/cache
USER 10001
EXPOSE 3000
# No HEALTHCHECK: Kubernetes probes /api/health and /api/health?probe=live.
CMD ["node", "apps/web/server.js"]
