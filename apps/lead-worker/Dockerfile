# Build from the repo root: docker build -f apps/lead-worker/Dockerfile -t contactica-lead-worker .
FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/lead-worker/package.json apps/lead-worker/
COPY apps/mock-crm/package.json apps/mock-crm/
COPY packages/lead-contract/package.json packages/lead-contract/
COPY packages/lead-contract packages/lead-contract
COPY apps/lead-worker/tsconfig.json apps/lead-worker/tsconfig.build.json apps/lead-worker/
COPY apps/lead-worker/src apps/lead-worker/src
RUN pnpm install --filter @contactica/lead-worker... --no-frozen-lockfile \
 && pnpm --filter @contactica/lead-contract build \
 && pnpm --filter @contactica/lead-worker build \
 && pnpm --filter @contactica/lead-worker deploy --legacy --prod /out

FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /app/apps/lead-worker/dist ./dist
COPY --from=build /app/apps/lead-worker/package.json ./package.json
USER 10001
EXPOSE 4020
CMD ["node", "dist/index.js"]
