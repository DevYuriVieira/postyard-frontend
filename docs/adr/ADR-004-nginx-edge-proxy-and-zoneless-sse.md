# ADR-004: Hardened Nginx Edge Proxy & Angular 22 Zoneless TypeScript SFCs

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Chapter 6 of the Cod3r Docker Course introduced Nginx as a reverse proxy separating the front-end container from the backend API. Postyard evolves this pattern with zero-CVE non-root container hardening, Clean Architecture, WCAG 2.1 AA accessibility, and real-time microservice observability.

## Decision

1. **Hardened Non-Root Alpine 3.24 + Patched Nginx as Edge Reverse Proxy:**
   - Package the compiled Angular 22 static bundle inside `alpine:3.24` with `apk upgrade --no-cache` and patched `nginx 1.30.9-r0` running under a dedicated non-root user `postyard` (`UID/GID 1001:1001`, listening on `:8080`), replacing the legacy `nginxinc/nginx-unprivileged:1.27-alpine` tag to eliminate upstream CVEs (0 CRITICAL/HIGH in Trivy) and avoid Alpine system UID collisions (`klogd`).
   - Run with direct `ENTRYPOINT ["nginx", "-g", "daemon off;"]`, `read_only: true`, `tmpfs` mounts (`/tmp`, `/var/cache/nginx` owned by `1001:1001`), `cap_drop: [ALL]`, and `no-new-privileges:true`.
   - Route `/api/*` to `http://dispatch-api:8080` over `postyard_edge_net` using `resolver 127.0.0.11 valid=10s ipv6=off` (dynamic upstream DNS re-resolution across backend restarts), `limit_req_zone` (`20r/s`, `burst=40`), `client_max_body_size 128k`, and `map $http_x_correlation_id $correlation_id` + `proxy_hide_header X-Correlation-ID` so upstream correlation IDs survive intact without header duplication.
   - Configure `location = /api/events` with `proxy_buffering off` and HTTP/1.1 keep-alive for Server-Sent Events (SSE), and enforce `Content-Security-Policy`, `Permissions-Policy`, and `no-cache` vs `immutable` asset caching via shared `nginx/security-headers.conf`.
2. **Server-Sent Events (SSE) over WebSockets:**
   - Worker telemetry and message state transitions flow strictly server -> browser. Native `EventSource` works cleanly over HTTP/1.1 through Nginx with equal-jitter exponential reconnect backoff and zero extra broker protocol.
3. **Angular 22 Zoneless + Clean Architecture + 100% TypeScript Single-File Components:**
   - Organize the client into `domain`, `application`, `infrastructure`, and `presentation` layers with a Signal-based `DispatchStore` (`OnPush`, `switchMap` load cancellation, no NgRx).
   - Author every component as a single `.ts` file (`template` and `styles` inline), avoiding split `.html`/`.css`/`.scss`/`.js` files, enforcing `<= 500` lines per file and Clean Architecture import boundaries in CI (`scripts/check-hygiene.sh`).

## Consequences

- **Positive:** Eliminates CORS issues in containerized deployments, achieves 0 CRITICAL/HIGH Trivy findings in a ~27 MB runtime image, enforces proxy-layer rate limiting and CSP, preserves clean architectural boundaries, and keeps every component self-contained and easy to review.
- **Trade-off:** Requires `postyard_edge_net` (created by `postyard-backend`'s `compose.yaml`) before starting the containerized front-end.
