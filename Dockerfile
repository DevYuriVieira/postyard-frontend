FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY --chown=101:101 nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=101:101 /app/dist/postyard-frontend/browser /usr/share/nginx/html

USER 101

EXPOSE 8080

# Bypass /docker-entrypoint.d scripts so the container runs cleanly under read_only: true.
ENTRYPOINT ["nginx", "-g", "daemon off;"]
