# Container build for PR previews (see github.com/neolefty/pr-preview).
# Production doesn't use this: it is a static export, built nightly on its host.
FROM node:24-alpine AS build
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate
WORKDIR /app/web
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY web/ ./

# Both end up in the page's JavaScript, so neither is secret. The token must allow
# the preview hostnames; the build fails if it is missing.
ARG MAPBOX_TOKEN
ARG NEXT_PUBLIC_MAP_BOUNDS='{"sw": {"lat": 37.75, "lng": -90.45}, "ne": {"lat": 47.5, "lng": -80}}'
# Empty: load assets from whichever host serves the page, not production.
ENV MAPBOX_TOKEN=$MAPBOX_TOKEN NEXT_PUBLIC_MAP_BOUNDS=$NEXT_PUBLIC_MAP_BOUNDS ASSET_PREFIX=
RUN pnpm build

FROM caddy:2-alpine
COPY --from=build /app/web/out /srv
COPY <<'CADDY' /etc/caddy/Caddyfile
:8080 {
	root * /srv
	encode gzip
	try_files {path} {path}.html
	file_server
}
CADDY
EXPOSE 8080
