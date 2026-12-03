# syntax=docker/dockerfile:1
#
# Multi-stage Dockerfile for the NZ Auto WMS frontend (Vite + React + TypeScript).
#
# Stages:
#   deps       -> installs node_modules from the lockfile (shared, cache friendly)
#   dev        -> Vite dev server with HMR (used by docker-compose.dev.yml)
#   build      -> type-checks and produces the static production bundle in /app/dist
#   production -> nginx serving /app/dist (default target)
#
# NOTE: Vite inlines `import.meta.env.VITE_*` values at BUILD time, so the runtime
# configuration has to be provided as build arguments (see ARG block in `build`).

ARG NODE_VERSION=24-alpine

# ---------------------------------------------------------------------------
# base
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS base
WORKDIR /app
# Keep npm non-interactive and quiet inside build logs
ENV npm_config_update_notifier=false \
    npm_config_fund=false \
    npm_config_audit=false

# ---------------------------------------------------------------------------
# deps: deterministic install from package-lock.json
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# ---------------------------------------------------------------------------
# dev: hot-reloading development server
# ---------------------------------------------------------------------------
FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# ---------------------------------------------------------------------------
# build: production bundle
# ---------------------------------------------------------------------------
FROM base AS build
ARG VITE_API_URL=http://localhost:3000
ARG VITE_PUSHER_KEY=
ARG VITE_PUSHER_CLUSTER=us2
ENV NODE_ENV=production \
    VITE_API_URL=${VITE_API_URL} \
    VITE_PUSHER_KEY=${VITE_PUSHER_KEY} \
    VITE_PUSHER_CLUSTER=${VITE_PUSHER_CLUSTER}

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# production: static files behind nginx
# ---------------------------------------------------------------------------
FROM nginx:alpine AS production

# Replace the default server block with our SPA-aware configuration
RUN rm -f /etc/nginx/conf.d/default.conf
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
