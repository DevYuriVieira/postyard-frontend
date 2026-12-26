# ADR-004: Nginx Unprivileged Edge Proxy & Angular 22 Zoneless TypeScript SFCs

- **Status:** Accepted
- **Date:** 2026-12-25
- **Context:** Chapter 6 of the Cod3r Docker Course introduced Nginx as a reverse proxy separating the front-end container from the backend API. Postyard evolves this pattern with modern container hardening, Clean Architecture, and real-time microservice observability.

## Decision

1. **Nginx Unprivileged as Edge Reverse Proxy:**
   - Package the compiled Angular 22 static bundle inside `nginxinc/nginx-unprivileged:1.27-alpine` (non-root UID `101`, listening on `:8080`).
   - Route `/api/*` to `http://dispatch-api:8080` over the shared `postyard_edge_net` Docker bridge with `limit_req_zone` rate limiting (`20r/s`, `burst=40`).
   - Configure `location = /api/events` with `proxy_buffering off` and HTTP/1.1 keep-alive for Server-Sent Events (SSE).
2. **Server-Sent Events (SSE) over WebSockets:**
   - Worker telemetry and message state transitions flow strictly server -> browser. Native `EventSource` works cleanly over HTTP/1.1 through Nginx with built-in automatic reconnection and zero extra broker protocol.
3. **Angular 22 Zoneless + Clean Architecture + 100% TypeScript Single-File Components:**
   - Organize the client into `domain`, `application`, `infrastructure`, and `presentation` layers with a Signal-based `DispatchStore` (`OnPush`, no NgRx).
   - Author every component as a single `.ts` file (`template` and `styles` inline), avoiding split `.html`/`.css`/`.scss`/`.js` files, keeping every file `<= 500` lines, 100% English, and free of redundant comments.

## Consequences

- **Positive:** Eliminates CORS issues in containerized deployments, enforces proxy-layer rate limiting, preserves clean boundaries, and keeps every component self-contained and easy to review.
- **Trade-off:** Requires `postyard_edge_net` (created by `postyard-backend`'s `compose.yaml`) before starting the containerized front-end.
