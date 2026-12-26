FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM alpine:3.24

RUN apk upgrade --no-cache \
    && apk add --no-cache nginx \
    && rm -f /etc/nginx/http.d/default.conf \
    && mkdir -p /var/cache/nginx /usr/share/nginx/html \
    && chown -R 100:101 /var/cache/nginx /usr/share/nginx/html

COPY --chown=100:101 nginx/nginx.conf /etc/nginx/nginx.conf
COPY --chown=100:101 nginx/default.conf /etc/nginx/http.d/default.conf
COPY --from=builder --chown=100:101 /app/dist/postyard-frontend/browser /usr/share/nginx/html

USER 100:101

EXPOSE 8080

ENTRYPOINT ["nginx", "-g", "daemon off;"]
