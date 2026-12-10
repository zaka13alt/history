FROM node:22-bookworm-slim AS node-builder
WORKDIR /app
COPY node/package*.json ./
RUN npm install --omit=dev --include=optional
COPY node/ ./


FROM node:22-bookworm-slim AS filesrv-builder
WORKDIR /filesrv
COPY filesrv/package*.json ./
RUN npm install --omit=dev
COPY filesrv/ ./


FROM node:22-bookworm-slim
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN curl -L "https://caddyserver.com/api/download?os=linux&arch=amd64" -o /usr/bin/caddy \
    && chmod +x /usr/bin/caddy \
    && /usr/bin/caddy version

COPY --from=node-builder /app /app
COPY --from=filesrv-builder /filesrv /filesrv
COPY Caddyfile /etc/caddy/Caddyfile
COPY public/ /usr/share/caddy/

RUN printf '%s\n' \
    '#!/bin/sh' \
    'set -e' \
    'node /app/index.js &' \
    'NODE_PID=$!' \
    'WEBROOT=/usr/share/caddy PORT=8080 HOST=127.0.0.1 node /filesrv/filesrv.mjs &' \
    'FILESRV_PID=$!' \
    'sleep 1' \
    'caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &' \
    'CADDY_PID=$!' \
    'cleanup() { kill "$NODE_PID" "$FILESRV_PID" "$CADDY_PID" 2>/dev/null || true; }' \
    'trap cleanup INT TERM EXIT' \
    'wait -n "$NODE_PID" "$FILESRV_PID" "$CADDY_PID"' \
    > /start.sh \
    && chmod +x /start.sh

EXPOSE 443
CMD ["/start.sh"]
