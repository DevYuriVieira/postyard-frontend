# Postyard Frontend - Pragmatic Implementation Plan

Target stack: **Angular 22** (100% TypeScript Single-File Components · Clean Architecture · Zoneless + Signals + Standalone + Reactive Forms), **Vitest**, **Nginx Unprivileged**, **Docker Compose V2**.

**Strict Engineering Rules:** 100% English · Zero `.html`/`.css`/`.scss`/`.js` component/script files · Clean Code & Clean Architecture · Max 500 LOC per file · Minimal comments (critical invariants only).

## Phase 1: Angular 22 Bootstrap & Dev Proxy
- [x] Scaffold Angular 22 standalone/zoneless project with `--inline-template --inline-style` (TypeScript + JSON configs only, matching `@angular/core ^22.1.2` + `vitest`).
- [x] Configure `proxy.conf.json` for local `ng serve` (`/api` -> `http://localhost:8080`) matching Nginx reverse proxy routing.

## Phase 2: Clean Architecture Layers (`domain`, `application`, `infrastructure`)
- [x] Implement pure `domain/models` matching `dispatch-api` REST & SSE contracts.
- [x] Implement `application/ports/dispatch-gateway.port.ts` and `application/store/dispatch.store.ts` (`signal` + `computed`).
- [x] Implement `infrastructure/http/dispatch-http.adapter.ts` and `infrastructure/sse/dispatch-sse.adapter.ts` (`EventSource('/api/events')` with clean teardown and reconnect).

## Phase 3: Presentation Console (100% TypeScript SFCs)
- [x] Build `compose-form.ts` (Reactive Forms validation, optional `Idempotency-Key`, `simulateFailure` toggle, and one-click "Dispatch 30-Email Batch" button).
- [x] Build `worker-strip.ts` showing active scaled `delivery-worker` container hostnames, heartbeat status, and processed counts.
- [x] Build `queue-metrics.ts` (Pending / Retrying / Sent / DLQ counters + Mailpit link).
- [x] Build `message-table.ts` with status filter tabs, visible `correlationId` trace badge, expandable delivery attempt audit log, and one-click **Replay DLQ**.

## Phase 4: Multi-Stage Non-Root Docker, Unit Tests & CI
- [x] Create multi-stage `Dockerfile` (`node:22-alpine` -> `nginxinc/nginx-unprivileged:1.27-alpine` with `nginx/default.conf`, compatible with `read_only: true` + `cap_drop: [ALL]`).
- [x] Write focused Vitest specs covering `DispatchStore`, `ComposeFormComponent`, and `MessageTableComponent`.
- [x] Enforce in CI: every `.ts` file `<= 500` lines, 100% English, zero split `.html`/`.css`/`.scss`/`.js` component/script files, minimal comments.
- [ ] Verify end-to-end integration against `postyard-backend` running with `docker compose up --scale delivery-worker=3` (SPA, `X-Correlation-ID`, SSE `CONNECTED`, and RFC 9457 `400` verified live; full `scripts/verify-e2e.sh` pending two `postyard-backend` runtime fixes).
- [x] Add `.github/workflows/ci.yml` running Vitest + `<= 500 LOC` gate + `ng build` + Docker build + Trivy scan.
