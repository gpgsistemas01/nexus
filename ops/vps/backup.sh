#!/bin/sh

set -eu
umask 077

if [ "$#" -ne 2 ]; then
    echo "Uso: $0 <archivo-env> <directorio-de-respaldos>" >&2
    exit 2
fi

repo=$(CDPATH='' cd -- "$(dirname -- "$0")/../.." && pwd)
mkdir -p -- "$2"
out=$(mktemp "$2/.nexus-XXXXXX")
trap 'rm -f -- "$out"' EXIT
trap 'exit 1' HUP INT TERM

docker compose --env-file "$1" -f "$repo/compose.vps.yml" exec -T db \
    pg_dump --username nexus_migrator --dbname nexus --format custom --schema public \
    --no-owner --no-privileges --lock-wait-timeout=30s > "$out"
docker compose --env-file "$1" -f "$repo/compose.vps.yml" exec -T db pg_restore --list \
    < "$out" > /dev/null

backup="$2/nexus-$(date -u +%Y%m%dT%H%M%S)-${out##*-}.dump"
mv -- "$out" "$backup"
printf '%s\n' "$backup"
