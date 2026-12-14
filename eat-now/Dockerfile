# =========================
# Stage 1: build the Angular app
# =========================
FROM node:20-alpine AS build-step

WORKDIR /app

# Reproducible, cache-friendly install (only re-runs when the lockfile changes)
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npx ng build --configuration production

# =========================
# Stage 2: serve with nginx (reverse proxy to the backend gateway)
# =========================
# 1.28 (stable) supports `resolve` on upstream servers, needed to follow ALB IP changes.
FROM nginx:1.28-alpine

# Backend gateway (host:port) for REST, and the communication service (host:port) for /ws.
# Override per environment, e.g. -e API_UPSTREAM=zeste-gateway.zeste.svc.cluster.local:80
# or the internal ALB DNS name. These defaults keep the current single-server setup working.
ENV API_UPSTREAM=172.31.44.200:5000 \
    WS_UPSTREAM=172.31.44.200:5003 \
    API_UPSTREAM_SCHEME=http \
    TRUSTED_PROXY_CIDR=10.0.0.0/8 \
    CSP_CONNECT_EXTRA="" \
    PUBLIC_API_BASE_URL="" \
    PUBLIC_WS_BASE_URL=/ws \
    SENTRY_DSN=""

RUN rm -f /etc/nginx/conf.d/default.conf
COPY docker/templates/ /etc/nginx/templates/
COPY docker/15-zeste-env.envsh /docker-entrypoint.d/15-zeste-env.envsh
# Normalise line endings (the repo is edited on Windows) and make the hook executable.
RUN sed -i 's/\r$//' /docker-entrypoint.d/15-zeste-env.envsh \
    && find /etc/nginx/templates -type f -exec sed -i 's/\r$//' {} + \
    && chmod +x /docker-entrypoint.d/15-zeste-env.envsh

COPY --from=build-step /app/dist/eat-now/browser /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
