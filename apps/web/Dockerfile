# eZAZI doctor webapp (apps/web) — static React/Vite SPA served by nginx.
#
# Build context must be the MONOREPO ROOT, not apps/web — this app depends on
# the @ezazi/api-client, @ezazi/config, @ezazi/types, @ezazi/clinical-rules
# workspace packages, and npm workspaces needs the full tree to resolve them.
# From the repo root:
#
#   docker build -f apps/web/Dockerfile \
#     --build-arg VITE_AUTH_GATEWAY_URL=https://... \
#     --build-arg VITE_PORTAL_URL=https://... \
#     --build-arg VITE_CONFIG_URL=https://... \
#     --build-arg VITE_OPENMRS_URL=/openmrs/ws/rest/v1 \
#     --build-arg VITE_RECAPTCHA_SITE_KEY=... \
#     --build-arg VITE_CLIENT_ID=default \
#     --build-arg VITE_BASE_PATH=/intelehealth \
#     -t ezazi-web .
#
# Expected deployment: the reverse proxy in front of this container forwards
# the /intelehealth prefix UNCHANGED (it does not strip it), and nginx.conf
# strips it itself — so the built app (VITE_BASE_PATH=/intelehealth) works both
# behind that proxy and, with VITE_BASE_PATH unset, served from the root. If the
# proxy is ever changed to strip the prefix instead, nothing here needs to change.
#
# All VITE_* build args get compiled into the JS bundle (Vite env vars are
# build-time, not runtime) — there is no way to change them by restarting
# the container, only by rebuilding the image.

# ---- builder ----
FROM node:20-alpine AS builder
WORKDIR /app

# Manifests only, for layer caching — this layer only invalidates when a
# package.json actually changes, not on every source edit. All workspaces
# must be present (not just apps/web + packages/*) or npm's workspace
# resolution errors on the ones missing from `workspaces` in package.json.
#
# IMPORTANT: every time a new package is added under packages/ or apps/,
# add its package.json here too. If one is missing, npm treats it as an
# external dependency and fails with a 404 from registry.npmjs.org.
COPY package.json turbo.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/api-client/package.json packages/api-client/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/clinical-rules/package.json packages/clinical-rules/package.json
COPY packages/schemas/package.json packages/schemas/package.json
COPY packages/services/package.json packages/services/package.json

# `npm install`, not `npm ci` — package-lock.json is gitignored in this repo
# (see .gitignore), so it won't exist in a fresh checkout for `npm ci` to
# validate against. Once the lockfile is committed, switch this to
# `npm ci` for reproducible, faster installs.
RUN npm install

# Source for apps/web and the @ezazi/* packages it imports — their
# package.json "main"/"types" point at raw src/index.ts (see
# packages/*/package.json), so no separate build step is needed for them.
COPY apps/web ./apps/web
COPY packages ./packages

ARG VITE_APP_ENV=production
ARG VITE_AUTH_GATEWAY_URL
ARG VITE_PORTAL_URL
ARG VITE_CONFIG_URL
# The doctor-profile feature's OpenMRS REST base. Without it the bundle calls
# `/provider`, `/location`, … on the app's own host (404). The default is
# same-origin (the app and OpenMRS share a host behind the same nginx), which
# also keeps the OpenMRS session cookie first-party.
ARG VITE_OPENMRS_URL=/openmrs/ws/rest/v1
ARG VITE_RECAPTCHA_SITE_KEY
ARG VITE_CLIENT_ID=default
ARG VITE_BASE_PATH

RUN printf 'VITE_APP_ENV=%s\nVITE_AUTH_GATEWAY_URL=%s\nVITE_PORTAL_URL=%s\nVITE_CONFIG_URL=%s\nVITE_OPENMRS_URL=%s\nVITE_RECAPTCHA_SITE_KEY=%s\nVITE_CLIENT_ID=%s\nVITE_BASE_PATH=%s\n' \
      "$VITE_APP_ENV" "$VITE_AUTH_GATEWAY_URL" "$VITE_PORTAL_URL" \
      "$VITE_CONFIG_URL" "$VITE_OPENMRS_URL" "$VITE_RECAPTCHA_SITE_KEY" "$VITE_CLIENT_ID" "$VITE_BASE_PATH" \
      > apps/web/.env.production

RUN npx turbo run typecheck build --filter=./apps/web...

# ---- runtime ----
FROM nginx:1.27-alpine AS runtime

# SPA fallback (try_files ... /index.html) — without this, any client-side
# route (e.g. /auth/login) 404s on direct load/refresh because nginx looks
# for a literal file/folder that doesn't exist. See apps/web/src/routes/
# app.routes.tsx — this app uses createBrowserRouter, not createHashRouter.
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O - http://localhost/ || exit 1
