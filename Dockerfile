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

ARG FLARE=false
# Modded FlareSolverr (coordinate-click Turnstile solving). Run from source.
ARG FLARESOLVERR_REPO=https://github.com/zaka13alt/flaresolvrr
ENV FLARE=${FLARE}
ENV FLARESOLVERR_URL=http://127.0.0.1:8191/v1
ENV CHROME_EXE_PATH=/usr/bin/chromium
RUN if echo "$FLARE" | grep -qiE '^(1|true|yes|on)$'; then \
        apt-get update \
        && apt-get install -y --no-install-recommends chromium chromium-driver python3 python3-venv python3-pip git ca-certificates \
        && git clone --depth 1 "$FLARESOLVERR_REPO" /opt/flaresolverr \
        && python3 -m venv /opt/flaresolverr/venv \
        && /opt/flaresolverr/venv/bin/pip install --no-cache-dir -r /opt/flaresolverr/requirements.txt \
        && rm -rf /var/lib/apt/lists/* ; \
    fi

COPY --from=node-builder /app /app
COPY --from=filesrv-builder /filesrv /filesrv
COPY Caddyfile /etc/caddy/Caddyfile
COPY public/ /usr/share/caddy/

RUN printf '%s\n' \
    '#!/bin/sh' \
    'set -e' \
    'FS_PID=""' \
    'if echo "$FLARE" | grep -qiE "^(1|true|yes|on)$" && [ -f /opt/flaresolverr/src/flaresolverr.py ]; then' \
    '  HOST=127.0.0.1 PORT=8191 /opt/flaresolverr/venv/bin/python /opt/flaresolverr/src/flaresolverr.py &' \
    '  FS_PID=$!' \
    'fi' \
    'node /app/index.js &' \
    'NODE_PID=$!' \
    'WEBROOT=/usr/share/caddy PORT=8080 HOST=127.0.0.1 node /filesrv/filesrv.mjs &' \
    'FILESRV_PID=$!' \
    'sleep 1' \
    'caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &' \
    'CADDY_PID=$!' \
    'cleanup() { kill "$NODE_PID" "$FILESRV_PID" "$CADDY_PID" $FS_PID 2>/dev/null || true; }' \
    'trap cleanup INT TERM EXIT' \
    'wait -n "$NODE_PID" "$FILESRV_PID" "$CADDY_PID"' \
    > /start.sh \
    && chmod +x /start.sh

EXPOSE 443
CMD ["/start.sh"]
