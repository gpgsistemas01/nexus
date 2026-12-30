FROM grafana/alloy:v1.16.1@sha256:51aeb9d829239345070619dad3edd6873186f913c84f45b365b74574fcb38ec0 AS alloy

FROM node:24-bookworm-slim AS base

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build

COPY back/package*.json back/prisma.config.ts ./
COPY back/src/ ./src/
COPY back/prisma/ ./prisma/
COPY --chmod=755 back/docker-entrypoint.sh ./docker-entrypoint.sh
RUN --mount=type=secret,id=proxy_ca --mount=type=cache,target=/root/.npm \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi \
    && npm ci --omit=dev \
    && ./node_modules/.bin/prisma generate

FROM base AS api

COPY --chown=node:node --from=build /app/ /app/

ENV NODE_ENV=production \
    HOME=/tmp \
    npm_config_cache=/tmp/.npm \
    PRISMA_ENGINES_CACHE_DIR=/tmp/prisma-engines
USER node

EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]

FROM api AS render

COPY --from=alloy /bin/alloy /usr/local/bin/alloy
COPY --chown=node:node ops/alloy/pipeline.alloy ops/render/source.alloy ./alloy/
COPY --chown=node:node ops/render/start-with-alloy.mjs ./start-with-alloy.mjs
