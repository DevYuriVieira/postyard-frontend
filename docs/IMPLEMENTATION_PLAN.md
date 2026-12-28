# Postyard Frontend - Pragmatic Implementation Plan

Target stack: **Angular 22** (100% TypeScript Single-File Components · Clean Architecture · Zoneless + Signals + Standalone + Reactive Forms), **Vitest**, **Playwright + Axe**, **Hardened Alpine 3.24 + Nginx 1.30**, **Docker Compose V2**.

**Strict Engineering Rules:** 100% English · Zero `.html`/`.css`/`.scss`/`.js` component/script files · Clean Code & Clean Architecture · Max 500 LOC per file · Minimal comments (critical invariants only).

## Phase 1: Angular 22 Bootstrap & Dev Proxy
- [x] Scaffold Angular 22 standalone/zoneless project with `--inline-template --inline-style` (TypeScript + JSON configs only, matching `@angular/core ^22.1.2` + `vitest`).
- [x] Configure `proxy.conf.json` for local `ng serve` (`/api` -> `http://localhost:8080`) matching Nginx reverse proxy routing.

## Phase 2: Clean Architecture Layers (`domain`, `application`, `infrastructure`)
- [x] Implement pure `domain/models` matching `dispatch-api` REST & SSE contracts.
- [x] Implement `application/ports/dispatch-gateway.port.ts` and `application/store/dispatch.store.ts` (`signal` + `computed`).
- [x] Implement `infrastructure/http/dispatch-http.adapter.ts` and `infrastructure/sse/dispatch-sse.adapter.ts` (`EventSource('/api/events')` with clean teardown and jittered reconnect).

## Phase 3: Presentation Console (100% TypeScript SFCs)
- [x] Build `compose-form.ts` (Reactive Forms validation, optional `Idempotency-Key`, `simulateFailure` toggle, and configurable `1..100` batch dispatch with default 30).
- [x] Build `worker-strip.ts` showing active scaled `delivery-worker` container hostnames, heartbeat status, and processed counts.
- [x] Build `queue-metrics.ts` (Pending / Retrying / Sent / DLQ counters + dynamic Mailpit link).
- [x] Build `message-table.ts` (with `attempt-audit-drawer.ts`) featuring status filter tabs, visible `correlationId` trace badge, expandable delivery attempt audit log, and one-click **Replay DLQ**.

## Phase 4: Multi-Stage Non-Root Docker, Testing Pyramid & CI
- [x] Create multi-stage `Dockerfile` (`node:22-alpine` -> hardened `alpine:3.24` + patched `nginx 1.30.9-r0` as dedicated `UID 1001:1001` `postyard` with `nginx/nginx.conf`, `nginx/security-headers.conf`, and `nginx/default.conf`, compatible with `read_only: true` + `cap_drop: [ALL]`).
- [x] Write comprehensive white-box & black-box Vitest specs (67 tests, 96%+ coverage with enforced CI thresholds) plus Playwright Chromium UAT, WCAG 2.1 AA (`@axe-core/playwright` in light & dark themes), edge security, and live E2E specs (11 tests).
- [x] Enforce in CI: every file `<= 500` lines, 100% English, zero split `.html`/`.css`/`.scss`/`.js` component/script files, and Clean Architecture import boundaries (`scripts/check-hygiene.sh`).
- [x] Verify end-to-end integration against `postyard-backend` running with `docker compose up --scale delivery-worker=3` (`scripts/verify-e2e.sh` + Playwright `e2e/live-stack.spec.ts` covering `X-Correlation-ID`, SSE, RFC 9457, `Idempotency-Key`, Mailpit delivery, and DLQ replay).
- [x] Add `.github/workflows/ci.yml` running hygiene gate + typecheck + Vitest coverage + `ng build` + hardened Docker build + Playwright UAT/WCAG/Edge Security + Trivy scan.
