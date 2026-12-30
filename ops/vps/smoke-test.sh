#!/bin/sh

# Ejecutar con sh desde un host Linux con Docker Compose, cURL y OpenSSL.
set -eu
umask 077

if [ "$#" -gt 1 ]; then
    echo "Uso: $0 [compose-adicional-de-compilacion]" >&2
    exit 2
fi

repo=$(CDPATH='' cd -- "$(dirname -- "$0")/../.." && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/nexus-vps-test.XXXXXX")
run="nexus-vps-test-$(date +%s)-$$"
image_version=${NEXUS_TEST_IMAGE_VERSION:-$run}
env_file="$work/stack.env"
source_project="$run-source"
restore_project="$run-restore"
http_port=${NEXUS_TEST_HTTP_PORT:-18081}
https_port=${NEXUS_TEST_HTTPS_PORT:-18443}

compose() {
    docker compose --env-file "$env_file" -f "$repo/compose.vps.yml" "$@"
}

cleanup() {
    result=$?
    trap - EXIT
    if [ "$result" != 0 ]; then
        compose -p "$source_project" logs --tail 40 || :
        compose -p "$restore_project" logs --tail 40 || :
    fi
    cleanup_failed=0
    compose -p "$source_project" down --volumes || cleanup_failed=1
    compose -p "$restore_project" down --volumes || cleanup_failed=1
    if [ "$cleanup_failed" = 0 ]; then
        rm -rf -- "$work"
    else
        printf 'Limpieza pendiente del ensayo en %s\n' "$work" >&2
        result=1
    fi
    exit "$result"
}

check_https() {
    curl --noproxy '*' --silent --show-error --fail --max-time 10 \
        --cacert "$work/certs/live/nexus/fullchain.pem" \
        --resolve "nexus.test:$https_port:127.0.0.1" "https://nexus.test:$https_port$1"
}

sql_app() {
    compose -p "$1" exec -T db sh -c '
        export PGPASSWORD="$NEXUS_DB_APP_PASSWORD"
        exec psql --no-psqlrc -h 127.0.0.1 -U nexus_app -d nexus -v ON_ERROR_STOP=1 -Atq "$@"
    ' sh -c "$2"
}

mkdir -p "$work/certs/live/nexus" "$work/certs/archive/nexus" "$work/acme/.well-known/acme-challenge"
chmod 755 "$work/acme" "$work/acme/.well-known" "$work/acme/.well-known/acme-challenge"
echo nexus-probe > "$work/acme/.well-known/acme-challenge/probe"
chmod 644 "$work/acme/.well-known/acme-challenge/probe"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=nexus.test \
    -addext subjectAltName=DNS:nexus.test -keyout "$work/certs/archive/nexus/privkey1.pem" \
    -out "$work/certs/archive/nexus/fullchain1.pem" 2>"$work/openssl.log"
ln -s ../../archive/nexus/privkey1.pem "$work/certs/live/nexus/privkey.pem"
ln -s ../../archive/nexus/fullchain1.pem "$work/certs/live/nexus/fullchain.pem"

{
    for key in NEXUS_DB_ADMIN_PASSWORD NEXUS_DB_MIGRATION_PASSWORD NEXUS_DB_APP_PASSWORD JWT_SECRET_ACCESS JWT_SECRET_REFRESH; do
        printf '%s=%s\n' "$key" "$(openssl rand -hex 32)"
    done
    printf 'NEXUS_VERSION=%s\nCOMPOSE_PROJECT_NAME=%s\nNEXUS_DOMAIN=nexus.test\n' "$image_version" "$source_project"
    printf 'NEXUS_BIND_IP=127.0.0.1\nNEXUS_HTTP_PORT=%s\nNEXUS_HTTPS_PORT=%s\n' "$http_port" "$https_port"
    printf 'NEXUS_CERT_ROOT=%s/certs\nNEXUS_ACME_ROOT=%s/acme\n' "$work" "$work"
} > "$env_file"
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

# El archivo del ensayo prevalece sobre variables de un posible despliegue en el host.
unset NEXUS_DB_ADMIN_PASSWORD NEXUS_DB_MIGRATION_PASSWORD NEXUS_DB_APP_PASSWORD JWT_SECRET_ACCESS JWT_SECRET_REFRESH
unset NEXUS_VERSION COMPOSE_PROJECT_NAME NEXUS_DOMAIN NEXUS_BIND_IP NEXUS_HTTP_PORT NEXUS_HTTPS_PORT NEXUS_CERT_ROOT NEXUS_ACME_ROOT

compose config --quiet
docker compose --env-file "$env_file" -f "$repo/compose.vps.yml" -f "$repo/compose.logs.yml" config --quiet
if [ -n "${NEXUS_TEST_IMAGE_VERSION:-}" ]; then
    docker image inspect "nexus-api:$image_version" "nexus-web:$image_version" > /dev/null
elif [ "$#" = 1 ]; then
    compose -f "$1" build app web
else
    compose build app web
fi
compose -p "$source_project" up -d --no-build --wait --wait-timeout 180
check_https /health/ready
vue_html=$(check_https /compras/materiales)
printf '%s\n' "$vue_html" | grep -q 'id="app"'
test "$(curl --noproxy '*' -fsS --max-time 10 "http://127.0.0.1:$http_port/.well-known/acme-challenge/probe")" = nexus-probe
location=$(curl --noproxy '*' -sS --max-time 10 -o /dev/null -w '%{redirect_url}' "http://127.0.0.1:$http_port/compras/materiales")
test "$location" = https://nexus.test/compras/materiales
test -z "$(compose -p "$source_project" port app 3000 2>/dev/null || :)"
test -z "$(compose -p "$source_project" port db 5432 2>/dev/null || :)"

test "$(sql_app "$source_project" "SELECT has_schema_privilege('public', 'CREATE')")" = f
test "$(sql_app "$source_project" "SELECT public.similarity('nexus', 'nexus') = 1")" = t
sql_app "$source_project" "INSERT INTO \"Department\" (key, name) VALUES ('vps_restore_probe', 'Sonda VPS')"
compose -p "$source_project" restart db
compose -p "$source_project" up -d --no-build --wait --wait-timeout 180
probe_count="SELECT count(*) FROM \"Department\" WHERE key = 'vps_restore_probe'"
test "$(sql_app "$source_project" "$probe_count")" = 1
migration_query='SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL'
finished_migrations=$(sql_app "$source_project" "$migration_query")
test "$finished_migrations" -gt 0

archive=$(sh "$repo/ops/vps/backup.sh" "$env_file" "$work/backups")
compose -p "$source_project" down --volumes
compose -p "$restore_project" up -d --wait --wait-timeout 120 db
archive_size=$(wc -c < "$archive")
head -c "$((archive_size / 2))" "$archive" > "$work/truncated.dump"
if compose -p "$restore_project" exec -T db sh /usr/local/bin/nexus-restore \
    < "$work/truncated.dump" > "$work/invalid-restore.log" 2>&1; then
    echo 'La restauración debe rechazar un respaldo incompleto.' >&2
    exit 1
fi
compose -p "$restore_project" exec -T db sh /usr/local/bin/nexus-restore < "$archive"
if compose -p "$restore_project" exec -T db sh /usr/local/bin/nexus-restore < "$archive"; then
    echo 'La restauración debe rechazar una base que ya contiene datos.' >&2
    exit 1
fi

test "$(sql_app "$restore_project" "$probe_count")" = 1
test "$(sql_app "$restore_project" "$migration_query")" = "$finished_migrations"
sql_app "$restore_project" "UPDATE \"Department\" SET name = 'Sonda restaurada' WHERE key = 'vps_restore_probe'"
test "$(sql_app "$restore_project" "SELECT version FROM \"Department\" WHERE key = 'vps_restore_probe'")" = 1
compose -p "$restore_project" up -d --no-build --wait --wait-timeout 180
check_https /health/ready
printf '\nArranque, HTTPS, persistencia, roles y restauración de PostgreSQL verificados (%s migraciones).\n' "$finished_migrations"
