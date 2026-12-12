FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
# Logs: only warnings and errors from nginx itself (not every worker start/stop),
# and no entrypoint chatter. Request lines still go to the access log.
ENV NGINX_ENTRYPOINT_QUIET_LOGS=1
RUN sed -i 's|^error_log .*|error_log /var/log/nginx/error.log warn;|' /etc/nginx/nginx.conf
# Where nginx forwards /v1, /api and /mcp (the backend service in docker compose).
ENV BACKEND_UPSTREAM=backend:8080
COPY nginx.conf /etc/nginx/templates/default.conf.template
# Behind Traefik/Easypanel etc.: trust X-Forwarded-For from TRUSTED_PROXIES (see the script).
COPY --chmod=755 real-ip.sh /docker-entrypoint.d/15-real-ip.sh
COPY --from=build /app/dist /usr/share/nginx/html
# Build stamp (set by CI; local builds say "dev"). Last, so it never busts the build cache.
ARG APP_VERSION=dev
ARG GIT_COMMIT=
ARG BUILD_DATE=
ENV SUMOROUTER_VERSION=$APP_VERSION \
    SUMOROUTER_COMMIT=$GIT_COMMIT \
    SUMOROUTER_BUILT_AT=$BUILD_DATE
