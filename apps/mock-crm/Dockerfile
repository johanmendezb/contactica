# Build from the repo root: docker build -f apps/mock-crm/Dockerfile -t contactica-mock-crm .
FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/mock-crm/package.json apps/mock-crm/
COPY apps/mock-crm/tsconfig.json apps/mock-crm/tsconfig.build.json apps/mock-crm/
COPY apps/mock-crm/src apps/mock-crm/src
# Only this package's manifest is present, so the install is scoped to it (the lockfile is not frozen for that reason).
RUN pnpm install --filter @contactica/mock-crm... --no-frozen-lockfile && pnpm --filter @contactica/mock-crm build

FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/apps/mock-crm/dist ./dist
COPY --from=build /app/apps/mock-crm/package.json ./package.json
USER 10001
EXPOSE 4010
CMD ["node", "dist/index.js"]
