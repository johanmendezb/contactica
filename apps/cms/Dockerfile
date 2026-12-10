# Build from apps/cms:  docker build -f apps/cms/Dockerfile -t contactica-cms apps/cms
# Directus is not forked: this image is the official release, pinned to the exact version the schema snapshot
# was taken from (schema diff rejects other versions), plus the committed snapshot for traceability.
# Content, users and secrets are never baked in: the database and environment come from the platform.
FROM directus/directus:12.7.0
COPY --chown=node:node schema/snapshot.yaml /directus/schema/snapshot.yaml
