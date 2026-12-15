# Stage 1: Build Angular 19 production bundle
FROM node:22-alpine AS build
WORKDIR /frontend

COPY package*.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# Stage 2: Hardened non-root Nginx serving SPA + reverse-proxying /api/ to backend
FROM nginxinc/nginx-unprivileged:alpine

USER root
RUN apk upgrade --no-cache && rm -rf /var/cache/apk/*
USER 101

LABEL org.opencontainers.image.source="https://github.com/Yggdrasil-Java/yggdrasil-frontend"       org.opencontainers.image.title="Yggdrasil Studio Frontend"       org.opencontainers.image.description="Angular 19 visual rules engine studio with BPMN 2.0, Backtesting and APM"       org.opencontainers.image.licenses="MIT"

ENV BACKEND_URL=http://yggdrasil-backend:8080

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /frontend/dist/yggdrasil-frontend/browser/ /usr/share/nginx/html/

EXPOSE 8080
USER 101

HEALTHCHECK --interval=20s --timeout=3s --start-period=5s --retries=3     CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
