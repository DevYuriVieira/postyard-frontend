FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM alpine:3.24

# Create dedicated UID/GID 1001 to avoid Alpine system UID collisions (e.g. busybox klogd).
RUN apk upgrade --no-cache \
    && apk add --no-cache nginx \
    && addgroup -g 1001 -S postyard \
    && adduser -u 1001 -S -G postyard -H -s /sbin/nologin postyard \
    && rm -f /etc/nginx/http.d/default.conf \
    && mkdir -p /var/cache/nginx /usr/share/nginx/html \
    && chown -R 1001:1001 /var/cache/nginx /usr/share/nginx/html

COPY --chown=1001:1001 nginx/nginx.conf /etc/nginx/nginx.conf
COPY --chown=1001:1001 nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --chown=1001:1001 nginx/default.conf /etc/nginx/http.d/default.conf
COPY --from=builder --chown=1001:1001 /app/dist/postyard-frontend/browser /usr/share/nginx/html

USER 1001:1001

EXPOSE 8080

ENTRYPOINT ["nginx", "-g", "daemon off;"]
