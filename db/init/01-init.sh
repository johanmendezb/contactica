#!/bin/bash
# Runs once, on first start of the Postgres data directory. Local development only.
# In production the provider creates databases and roles; passwords never live in git.
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE directus  LOGIN PASSWORD '${DIRECTUS_DB_PASSWORD}';
CREATE ROLE flyway    LOGIN PASSWORD '${FLYWAY_DB_PASSWORD}';
CREATE ROLE lead_app    LOGIN PASSWORD '${LEAD_APP_PASSWORD}';
CREATE ROLE lead_worker LOGIN PASSWORD '${LEAD_WORKER_PASSWORD}';

CREATE DATABASE content OWNER directus;
CREATE DATABASE leads   OWNER flyway;

-- App roles can connect to leads but not to content, and nobody else gets in by default.
REVOKE ALL ON DATABASE leads   FROM PUBLIC;
REVOKE ALL ON DATABASE content FROM PUBLIC;
GRANT CONNECT ON DATABASE leads TO lead_app, lead_worker;
SQL

# Public schema usage on leads is granted to the app roles by the Flyway migrations (V2).
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname leads <<SQL
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO flyway;
SQL
