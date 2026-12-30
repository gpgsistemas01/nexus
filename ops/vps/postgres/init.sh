#!/bin/sh

# El entrypoint de PostgreSQL lo ejecuta una sola vez para un volumen vacío.
set -eu

psql --no-psqlrc --set ON_ERROR_STOP=1 --username postgres --dbname nexus <<'SQL'
\getenv migrator_password NEXUS_DB_MIGRATION_PASSWORD
\getenv app_password NEXUS_DB_APP_PASSWORD

CREATE ROLE nexus_migrator LOGIN PASSWORD :'migrator_password';
CREATE ROLE nexus_app LOGIN PASSWORD :'app_password';

REVOKE ALL ON DATABASE nexus FROM PUBLIC;
GRANT CONNECT ON DATABASE nexus TO nexus_migrator, nexus_app;
GRANT TEMPORARY ON DATABASE nexus TO nexus_migrator;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO nexus_migrator;
GRANT USAGE ON SCHEMA public TO nexus_app;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

ALTER DEFAULT PRIVILEGES FOR ROLE nexus_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO nexus_app;
ALTER DEFAULT PRIVILEGES FOR ROLE nexus_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO nexus_app;
SQL
