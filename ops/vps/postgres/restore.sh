#!/bin/sh

set -eu

objects=$(psql --no-psqlrc --set ON_ERROR_STOP=1 --username nexus_migrator --dbname nexus \
    --tuples-only --no-align --command "
        SELECT count(*) FROM pg_class
        WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
    ")
if [ "$objects" != 0 ]; then
    echo "Restaura en un PostgreSQL nuevo, antes de iniciar las migraciones." >&2
    exit 1
fi

# El esquema y pg_trgm ya existen por el bootstrap. Se restauran sus objetos de Nexus.
exec pg_restore --username nexus_migrator --dbname nexus --schema public --strict-names \
    --single-transaction --exit-on-error --no-owner --no-privileges
