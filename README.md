# Postyard Frontend

<div align="center">

[![Postyard Frontend CI](https://github.com/DevYuriVieira/postyard-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/DevYuriVieira/postyard-frontend/actions/workflows/ci.yml)
[![Angular 22](https://img.shields.io/badge/Angular-22.1%20Zoneless-DD0031?logo=angular&logoColor=white)](https://angular.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0%20Strict%20SFCs-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Clean Architecture](https://img.shields.io/badge/Clean%20Architecture-CI%20Enforced-111111)](#4-clean-architecture--ci-hygiene-gate)
[![Vitest](https://img.shields.io/badge/Vitest-14%20Suites%20%7C%2067%20Passing-6E9F18?logo=vitest&logoColor=white)](#9-automated-testing-pyramid-vitest--playwright)
[![Coverage](https://img.shields.io/badge/Coverage-96.74%25%20Stmts%20%7C%2097.05%25%20Lines-brightgreen)](#9-automated-testing-pyramid-vitest--playwright)
[![Playwright](https://img.shields.io/badge/Playwright-UAT%20%7C%20Axe%20WCAG%20%7C%20Live%20E2E-2EAD33?logo=playwright&logoColor=white)](#9-automated-testing-pyramid-vitest--playwright)
[![WCAG 2.1 AA](https://img.shields.io/badge/WCAG%202.1%20AA-0%20Violations%20(Light%20%26%20Dark)-005A9C)](#7-monochrome-design-system-night-mode--wcag-21-aa)
[![Bundle](https://img.shields.io/badge/Initial%20Bundle-92.68%20KB%20Transfer-141517)](#10-edge-containerization--nginx-hardening)
[![Nginx Edge](https://img.shields.io/badge/Nginx-1.30.9%20Alpine%203.24%20(UID%201001)-009639?logo=nginx&logoColor=white)](#10-edge-containerization--nginx-hardening)
[![Trivy](https://img.shields.io/badge/Trivy-0%20CRITICAL%2FHIGH%20CVEs-1904DA?logo=aquasecurity&logoColor=white)](#11-cicd-pipeline--supply-chain-governance)

**Real-Time Asynchronous Email Dispatch & Scalable Worker Observability Console**<br>
*An Angular 22 Single Page Application authored as 100% TypeScript Single-File Components (Zoneless Signals, OnPush, Clean Architecture) behind a hardened non-root Alpine 3.24 + Nginx 1.30 reverse proxy featuring zero-buffer SSE, dynamic Docker DNS resolution, edge rate limiting, `X-Correlation-ID` propagation, RFC 9457 alerts, configurable 1..100 batch dispatch, and one-click Dead-Letter Queue replay.*

Companion back-end repository: **[postyard-backend](https://github.com/DevYuriVieira/postyard-backend)** (Java 21 · Spring Boot 4.2.1 · `dispatch-api` + scaled `delivery-worker` · PostgreSQL 17 Transactional Outbox · Redis 7 Streams · Mailpit · 3 Isolated Docker Networks)

</div>

---

## Visual Preview

<p align="center">
  <img src="docs/screenshots/console-light.png" alt="Postyard Observability Console - Light Mode" width="49%" />
  <img src="docs/screenshots/console-dark.png" alt="Postyard Observability Console - Night Mode" width="49%" />
</p>

---

## Executive Engineering Summary

| Engineering Area | Implementation in Postyard Frontend |
|---|---|
| **Framework & Reactivity** | **Angular 22.1** (`provideZonelessChangeDetection`, standalone components, Signals + `computed()`, `OnPush`, Typed Reactive Forms, `HttpClient(withFetch())`) |
| **100% TypeScript SFC Rule** | Every component uses inline `template` and inline `styles` inside `.ts` files, shipping **zero** split `.html`, `.css`, `.scss`, or `.js`/`.mjs` files (only bundler-required `src/index.html`) |
| **Clean Architecture Gate** | Strict inward layers (`domain` <- `application` <- `infrastructure` / `presentation`) plus `<= 500 LOC/file` cap mechanically enforced in CI by [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh) |
| **Real-Time Telemetry (SSE)** | Named `EventSource` stream (`/api/events`) handling `CONNECTED`, `HEARTBEAT`, and all 6 dispatch lifecycle events with **equal-jitter exponential reconnect backoff**, debounced burst coalescing (`150 ms`), and monotonic state transitions mirroring `dispatch-api` |
| **Concurrency & Tab Efficiency** | `switchMap`-cancelled query pipelines (`messageLoad$`, `detailLoad$`, `clusterLoad$`), isolated cluster degraded badge, and Page Visibility API polling pause/resume (`visibilitychange`) |
| **Dispatch & Resilience UX** | Single email dispatch with UUID `Idempotency-Key` generator and `200 X-Idempotency-Replayed` deduplication banner, configurable **`1..100` batch size selector** (default `30`), `simulateFailure` toggle, expandable per-attempt SMTP audit drawer, one-click Trace ID copy, and **Replay DLQ** |
| **Error Contract (RFC 9457)** | [`problem-detail.mapper.ts`](src/app/infrastructure/http/problem-detail.mapper.ts) normalizes Spring Boot `ProblemDetail` (`400` field errors, `404`, `409 currentStatus`, `422 idempotencyKey`), Nginx `429` rate limits, `502/503/504` gateway errors, and network failures |
| **Design System & Night Mode** | Restraint-driven **monochrome Light & Night Mode** (`data-theme` persisted in `localStorage` with `prefers-color-scheme` fallback), `tabular-nums` telemetry counters, and **0 WCAG 2.1 AA violations** verified by `@axe-core/playwright` in both themes |
| **Edge Proxy & Hardening** | Multi-stage `node:22-alpine` -> **`alpine:3.24` + patched `nginx 1.30.9-r0`** (~27 MB, dedicated `UID/GID 1001:1001` `postyard`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, **0 CRITICAL/HIGH Trivy CVEs**) |
| **Nginx Routing & Security** | Dynamic Docker DNS (`resolver 127.0.0.11 valid=10s`, `resolver_timeout 2s`), `limit_req_zone` (`20r/s`, burst `40`), `client_max_body_size 128k`, zero-buffer SSE (`/api/events`), canonical `X-Correlation-ID` preservation without duplication, strict `CSP`, `Permissions-Policy`, and `no-cache` vs `immutable` asset caching |
| **Testing Pyramid** | **14 Vitest suites / 67 passing tests** (`96.74%` statements, `92.28%` branches, `86.2%` functions, `97.05%` lines with enforced CI thresholds) + **11 Playwright Chromium specs** (UAT, WCAG 2.1 AA in Light/Dark, Edge Headers, and live backend + Mailpit E2E) |
| **Supply-Chain CI/CD** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) with full commit-SHA pinned GitHub Actions (`checkout`, `setup-node`, `upload-artifact`, `trivy-action`), hygiene gate, strict `tsc`, Vitest coverage gate, production build, hardened container Playwright tests, and Trivy scan |

---

## Table of Contents

<details open>
<summary><b>Click to expand / collapse full table of contents</b></summary>

1. [Origin & Modernization Reference (Cod3r 2017 -> Postyard 2026)](#1-origin--modernization-reference-cod3r-2017---postyard-2026)
2. [Core Capabilities](#2-core-capabilities)
3. [System, Edge Proxy & Real-Time Architecture](#3-system-edge-proxy--real-time-architecture)
4. [Clean Architecture & CI Hygiene Gate](#4-clean-architecture--ci-hygiene-gate)
5. [Real-Time SSE Lifecycle, Monotonic Guard & Concurrency](#5-real-time-sse-lifecycle-monotonic-guard--concurrency)
6. [Backend API & RFC 9457 Contract Parity](#6-backend-api--rfc-9457-contract-parity)
7. [Monochrome Design System, Night Mode & WCAG 2.1 AA](#7-monochrome-design-system-night-mode--wcag-21-aa)
8. [Client Failure Scenarios & Resilience Matrix](#8-client-failure-scenarios--resilience-matrix)
9. [Automated Testing Pyramid (Vitest & Playwright)](#9-automated-testing-pyramid-vitest--playwright)
10. [Edge Containerization & Nginx Hardening](#10-edge-containerization--nginx-hardening)
11. [CI/CD Pipeline & Supply-Chain Governance](#11-cicd-pipeline--supply-chain-governance)
12. [Repository Structure & Technology Stack](#12-repository-structure--technology-stack)
13. [Getting Started, Scripts & Live Integration](#13-getting-started-scripts--live-integration)
14. [Architectural Decisions & Deliberate Scope](#14-architectural-decisions--deliberate-scope)
15. [Quality Gate Summary & Documentation](#15-quality-gate-summary--documentation)

</details>

---

## 1. Origin & Modernization Reference (Cod3r 2017 -> Postyard 2026)

Inspired by **Chapter 6 (Multi-Container Email Sender with Nginx Reverse Proxy & Workers)** from the classic **Curso de Docker** by **Cod3r** (*Juracy Filho & Leonardo Leitão*, v1.0, 2017). Rather than replicating a 2017 static form behind an unhardened `nginx:1.13` image, Postyard re-engineers the edge and operator interface for 2026 production standards without overengineering:

| Dimension | Original Cod3r Course (2017) | Postyard Frontend (2026) |
|---|---|---|
| **UI Architecture** | Single static HTML `<form>` | **Angular 22** Zoneless Signals, `OnPush`, Typed Reactive Forms, **100% TypeScript SFCs**, Clean Architecture |
| **Dispatch Workflows** | Basic single form post | Single dispatch with `Idempotency-Key` deduplication + configurable **`1..100` batch fan-out** + `simulateFailure` toggle + one-click **Replay DLQ** |
| **Live Observability** | Manual terminal `docker logs` | Zero-buffer **SSE (`/api/events`)**, live scaled `delivery-worker` heartbeat cards with stale detection, KPI strip, and per-attempt SMTP audit drawer |
| **Error & Trace Handling** | Plain HTTP errors | **RFC 9457 `ProblemDetail`** banners with field errors + canonical `X-Correlation-ID` propagation and one-click Trace ID copy |
| **Reverse Proxy & Runtime** | `nginx:1.13` running as `root` | Hardened **`alpine:3.24` + `nginx 1.30.9-r0`** (~27 MB, `UID 1001:1001`, `read_only`, `cap_drop: [ALL]`, dynamic Docker DNS, rate limiting, CSP, **0 Trivy CVEs**) |
| **Accessibility & Theming** | None | Strict monochrome **Light & Night Mode**, WAI-ARIA 1.2 roving tablist, **0 WCAG 2.1 AA violations** (`@axe-core/playwright`) |
| **Verification** | Manual browser check | **67 Vitest specs** (`96.74%` stmts) + **11 Playwright specs** + `scripts/verify-e2e.sh` + CI hygiene & Trivy gates |

---

## 2. Core Capabilities

1. **Unified Telemetry & KPI Strip (`QueueMetricsComponent`):** Live Pending (`queued + active + Redis jobs stream length`), Retrying (`ZSET backoff depth`), Sent (`SMTP 250 OK`), Dead-Letter (`DLQ stream length`), and dynamic Mailpit Inbox link (`:8025`) rendered with `tabular-nums`.
2. **Dispatch Composer with `1..100` Batch Selector (`ComposeFormComponent`):** Typed Reactive Form aligned to `dispatch-api` validation limits (`recipient <= 245`, `subject <= 180`, `body <= 10,000`, `idempotencyKey <= 128`, `batchCount 1..100`), UUID `Idempotency-Key` generator/clear controls, `simulateFailure` toggle to exercise Full-Jitter retries into `DEAD_LETTER`, and an independent batch control that never blocks single-email submission.
3. **Scaled Delivery Worker Rack (`WorkerStripComponent`):** Displays every scaled `delivery-worker` container hostname (`--scale delivery-worker=3`), processed email count, start time, last heartbeat, and a visibility-aware zoneless clock that flags workers `STALE` after `12 s` without a beat.
4. **Delivery Ledger & Per-Attempt Audit Trail (`MessageTableComponent`, `StatusFilterTabsComponent`, `AttemptAuditDrawerComponent`):** WAI-ARIA 1.2 keyboard-navigable status tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), one-click `X-Correlation-ID` clipboard copy, server-side pagination, expandable per-attempt SMTP audit log (`attemptNumber`, `outcome`, `workerId`, `durationMs`, `errorMessage`), and one-click **Replay DLQ**.
5. **Monochrome Light & Night Mode (`App`):** Topbar theme switcher persisting `postyard:theme` in `localStorage` with `prefers-color-scheme: dark` fallback and synchronized native `color-scheme`.

---

## 3. System, Edge Proxy & Real-Time Architecture

```mermaid
flowchart LR
  subgraph Client ["Browser (Angular 22 Zoneless SPA)"]
    UI["Presentation SFCs\n(OnPush + Signals + Light/Dark)"]
    Store["DispatchStore\n(switchMap Loads + 150ms SSE Debounce)"]
    Http["DispatchHttpAdapter\n(HttpClient fetch + RFC 9457 Mapper)"]
    Sse["DispatchSseAdapter\n(Named EventSource + Equal-Jitter Backoff)"]
    UI --> Store
    Store --> Http
    Store --> Sse
  end

  subgraph Edge ["Hardened Nginx Edge Proxy (:8088 -> :8080, UID 1001)"]
    Static["Static SPA Assets\n(CSP + immutable / no-cache)"]
    ApiProxy["/api/* Proxy\n(20r/s burst 40 · 128k cap · 127.0.0.11 DNS)"]
    SseProxy["/api/events Proxy\n(proxy_buffering off · HTTP/1.1 · 3600s)"]
  end

  subgraph Backend ["postyard-backend (postyard_edge_net)"]
    API["dispatch-api:8080\n(Java 21 · Spring Boot 4.2.1)"]
    Workers["delivery-worker (x3)\n(Redis Streams + Mailpit SMTP)"]
    Mailpit["Mailpit Inbox UI (:8025)"]
  end

  Client -->|"GET / & hashed JS"| Static
  Http -->|"/api/messages, /batch, /replay, /workers"| ApiProxy --> API
  Sse -->|"GET /api/events"| SseProxy --> API
  API <--> Workers --> Mailpit
  Client -.->|"Inspect Delivered Emails"| Mailpit
```

---

## 4. Clean Architecture & CI Hygiene Gate

```text
  presentation/   (Angular 22 SFCs: ConsolePage + decoupled presentational widgets)
       │
       ▼
  application/    (DispatchGatewayPort, DispatchStreamPort, DispatchStore, zero HttpClient)
       │
       ▼
    domain/       (Pure TypeScript models, ProblemDetailError, monotonic guard, formatClockTime)
       ▲
       │ implements ports
infrastructure/   (DispatchHttpAdapter, toProblemDetailError, DispatchSseAdapter)
```

[`scripts/check-hygiene.sh`](scripts/check-hygiene.sh) runs as the first CI job (`hygiene-gate`) and fails the build on any violation:

| Enforced Gate | Rule | Current Status |
|---|---|---|
| **Max File Length** | `<= 500` lines (`wc -l`) across `src/`, `e2e/`, `nginx/`, `scripts/`, `.github/`, `Dockerfile`, `compose.yaml`, `playwright.config.ts` | PASS (largest file: `dispatch.store.ts` at `488` lines) |
| **100% TypeScript SFCs** | `0` `.html` (except `src/index.html`), `.css`, `.scss`, `.sass`, `.less`, `.js`, `.mjs`, `.cjs` files | PASS (`0` split files) |
| **Domain Isolation** | `src/app/domain` cannot import `@angular/*`, `rxjs`, `@application/*`, `@infrastructure/*`, or `@presentation/*` | PASS |
| **Application Isolation** | `src/app/application` cannot import `@infrastructure/*`, `@presentation/*`, or `@angular/common/http` | PASS |
| **Presentational Decoupling** | `src/app/presentation/console/components` cannot import `@application/*` or `@infrastructure/*` | PASS |

---

## 5. Real-Time SSE Lifecycle, Monotonic Guard & Concurrency

```mermaid
sequenceDiagram
  autonumber
  participant Page as ConsolePage
  participant Store as DispatchStore
  participant SSE as DispatchSseAdapter
  participant Nginx as Nginx Edge (/api/events)
  participant API as dispatch-api

  Page->>Store: initialize()
  Store->>SSE: connect()
  SSE->>Nginx: GET /api/events (EventSource)
  Nginx->>API: HTTP/1.1 zero-buffer proxy + X-Correlation-ID
  API-->>SSE: event: CONNECTED { timestamp }
  SSE-->>Store: packet { kind: CONNECTED }
  API-->>SSE: event: MESSAGE_SENT { messageId, status, attemptCount, workerId }
  SSE-->>Store: packet { kind: DISPATCH_EVENT }
  Store->>Store: canTransitionMonotonically(current, next, attempts)
  Note over Store: Terminal SENT never regresses on out-of-order SSE events
  Store->>Store: debounceTime(150ms) -> refreshClusterState + filtered list sync
  alt Stream drops / backend restarts
    Nginx--xSSE: onerror
    SSE-->>Store: STATE_CHANGE (RECONNECTING)
    SSE->>SSE: computeJitteredBackoffMs() in [ceiling/2, ceiling]
    SSE->>Nginx: Reconnect -> Nginx re-resolves dispatch-api via 127.0.0.11
  end
```

Key store concurrency invariants in [`dispatch.store.ts`](src/app/application/store/dispatch.store.ts):
- **Persistent Query Pipelines:** `messageLoad$`, `detailLoad$`, and `clusterLoad$` use `switchMap` on `pipelineSubscriptions` (destroyed only on injector teardown), preventing stale HTTP responses from overwriting newer filters/pages and keeping store queries operational across reconnects.
- **Debounced Burst Reconciliation:** Rapid `30`–`100` email batch SSE bursts coalesce over `150 ms` into a single cluster and ledger sync, while filtered tabs (`QUEUED`, `DEAD_LETTER`, etc.) immediately hide transitioned rows and replenish from the server.
- **Visibility-Aware Polling:** Background `5 s` cluster polling pauses while `document.visibilityState === 'hidden'` and reconciles immediately when the operator returns to the tab.

---

## 6. Backend API & RFC 9457 Contract Parity

| Method & Path | Frontend Adapter Method | Contract Highlights |
|---|---|---|
| `GET /api/messages` | `listMessages({ status, page, size })` | Server-side status filtering and pagination (`size=20`) |
| `GET /api/messages/{id}` | `getMessageDetail(id)` | URL-encoded ID returning `MessageDetail` (`message` + `attempts[]`) |
| `POST /api/messages` | `dispatchMessage(payload)` | Optional `Idempotency-Key` header; distinguishes `202 Accepted` vs `200 OK` + `X-Idempotency-Replayed: true` |
| `POST /api/messages/batch` | `dispatchBatch(payload)` | Dispatches `1..100` indexed emails sharing a single `correlationId` |
| `POST /api/messages/{id}/replay` | `replayMessage(id)` | Re-queues `DEAD_LETTER` messages (`202`) or surfaces RFC 9457 `409 Conflict` |
| `GET /api/workers` | `getClusterState()` | Active `delivery-worker` replicas + `QueueMetrics` stream/ZSET depths |
| `GET /api/events` | `DispatchSseAdapter.connect()` | Named SSE events: `CONNECTED`, `HEARTBEAT`, `MESSAGE_QUEUED`, `MESSAGE_PROCESSING`, `MESSAGE_RETRY_SCHEDULED`, `MESSAGE_SENT`, `MESSAGE_DEAD_LETTER`, `MESSAGE_REPLAYED` |

---

## 7. Monochrome Design System, Night Mode & WCAG 2.1 AA

- **Restrained Visual Hierarchy:** Pure neutral monochrome surfaces (`#fafafa` / `#ffffff` in Light Mode; `#0a0a0a` / `#121212` in Night Mode) with hairline `#e5e5e5` / `#242424` borders. Color is reserved strictly for `6 px` status signal dots and actionable failure indicators (`DEAD_LETTER`, failed attempts, `Replay DLQ`).
- **Typography & Numeric Stability:** System sans + monospace font stack (zero third-party font fetches, preserving `CSP: font-src 'self'`) with `font-variant-numeric: tabular-nums` on KPIs, worker counters, timestamps, and pagination summaries.
- **Verified Accessibility (`@axe-core/playwright`):**
  - **0 WCAG 2.1 Level A & AA violations** in both **Light Mode** and **Night Mode** (including open audit drawer and active RFC 9457 alert banner).
  - WAI-ARIA 1.2 roving-tabindex status filter (`ArrowRight`, `ArrowLeft`, `Home`, `End`) paired with `role="tabpanel"` and `aria-labelledby`.
  - Accessible `role="alert"` (`aria-live="assertive"`) for errors, `role="status"` (`aria-live="polite"`) for operational confirmations, `aria-invalid` + `aria-describedby` form validation, and `scope="col"` table semantics.

---

## 8. Client Failure Scenarios & Resilience Matrix

| # | Failure Scenario | Frontend & Edge Guarantee |
|---|---|---|
| **1** | **`dispatch-api` container restarts** | Nginx `resolver 127.0.0.11 valid=10s` re-resolves the new container IP without stale-IP `502`s |
| **2** | **Backend unreachable (`status: 0`)** | `toProblemDetailError` surfaces clear `Service Unavailable` banner; recovers automatically on next SSE heartbeat or cluster sync |
| **3** | **Transient cluster polling timeout** | Isolated to non-intrusive `Cluster telemetry degraded` badge without clobbering active form/replay banners |
| **4** | **SSE disconnect / proxy timeout** | `DispatchSseAdapter` transitions to `RECONNECTING` and backs off with equal jitter (`[ceiling/2, ceiling]`, max `15 s`) |
| **5** | **Out-of-order SSE after `SENT`** | `canTransitionMonotonically` rejects state regressions and lower `attemptCount` events |
| **6** | **Nginx rate limit exceeded (`429`)** | Mapped cleanly to `Rate Limit Exceeded` preserving Nginx `X-Correlation-ID` response header |
| **7** | **Duplicate `Idempotency-Key` (same payload)** | `200 OK` + `X-Idempotency-Replayed: true` renders info deduplication banner without double-counting `totalElements` |
| **8** | **Duplicate `Idempotency-Key` (altered payload)** | RFC 9457 `422 Unprocessable Content` mapped with `idempotencyKey`, `detail`, and `correlationId` |
| **9** | **Invalid DLQ replay (`409`) or validation (`400`)** | Renders RFC 9457 `title`, `detail`, `correlationId`, and structured field `errors` list |
| **10** | **Background browser tab** | Pauses cluster polling and worker stale clock while hidden; reconciles snapshot immediately on focus return |

---

## 9. Automated Testing Pyramid (Vitest & Playwright)

```text
Verified Local & CI Results:
  Hygiene Gate:        <= 500 LOC/file | 0 split SFC/JS files | Clean Architecture OK
  TypeScript Strict:   0 errors (tsconfig.app.json + tsconfig.spec.json)
  Vitest Suite:        14 / 14 files | 67 / 67 tests PASSED (0 failures)
  V8 Coverage:         96.74% Stmts | 92.28% Branches | 86.20% Funcs | 97.05% Lines
  Angular Build:       368.27 kB raw / 92.68 kB transfer (0 warnings)
  Playwright Chromium: 10 / 10 containerized UAT + WCAG (Light & Dark) + Edge Security PASSED
  Live Stack E2E:      e2e/live-stack.spec.ts + scripts/verify-e2e.sh verified vs 3 workers + Mailpit
```

| Layer | Suites | Tests | Verification Scope |
|---|---|---:|---|
| **Domain White-Box** | `message.model.spec.ts`, `time-format.spec.ts` | 6 | Terminal `SENT` guard, monotonic transitions, DLQ replay reset, 24h UTC clock formatting |
| **Application Store** | `dispatch.store.spec.ts` | 11 | `switchMap` load cancellation, debounced SSE coalescing, filtered replenishment, visibility pause/restore, degraded polling isolation |
| **Infrastructure Adapters** | `dispatch-http.adapter.spec.ts`, `problem-detail.mapper.spec.ts`, `dispatch-sse.adapter.spec.ts` | 17 | Query params, URL encoding, `Idempotency-Key` replay headers, RFC 9457 `400`/`404`/`409`/`422`/`429`/`5xx`, equal-jitter SSE backoff & teardown |
| **Presentation SFCs** | `app.spec.ts`, `console-page.spec.ts`, `compose-form.spec.ts`, `queue-metrics.spec.ts`, `worker-strip.spec.ts`, `status-filter-tabs.spec.ts`, `message-table.spec.ts`, `attempt-audit-drawer.spec.ts` | 33 | Light/Dark theme persistence, `1..100` batch validation, zoneless worker stale clock, WAI-ARIA roving tablist, clipboard Trace ID copy, audit drawer & DLQ replay |
| **Playwright E2E & NFR** | `acceptance.spec.ts`, `accessibility-security.spec.ts`, `live-stack.spec.ts` | 11 | Black-box UAT, `@axe-core/playwright` WCAG 2.1 AA in Light & Dark modes, keyboard navigation, Nginx CSP/headers, and live 3-worker + Mailpit E2E |

Coverage thresholds enforced in [`angular.json`](angular.json#L76-L84): `statements >= 90%`, `branches >= 85%`, `functions >= 80%`, `lines >= 90%`.

---

## 10. Edge Containerization & Nginx Hardening

- **Multi-Stage Image ([`Dockerfile`](Dockerfile)):** Compiles on `node:22-alpine` and copies only `/dist/postyard-frontend/browser` into `alpine:3.24` with `apk upgrade --no-cache` and patched `nginx 1.30.9-r0` (~27.4 MB final image, **0 CRITICAL/HIGH CVEs** in Trivy).
- **Least-Privilege Runtime ([`compose.yaml`](compose.yaml)):** Dedicated non-root user `postyard` (`UID/GID 1001:1001` avoiding Alpine system UID collisions), `read_only: true`, scoped `tmpfs` mounts (`/tmp`, `/var/cache/nginx`), `cap_drop: [ALL]`, `no-new-privileges:true`, `mem_limit: 128m`, `cpus: 0.5`, and native HTTP healthcheck.
- **Canonical Tracing & Security Headers ([`nginx/nginx.conf`](nginx/nginx.conf), [`nginx/security-headers.conf`](nginx/security-headers.conf), [`nginx/default.conf`](nginx/default.conf)):**
  - `map $http_x_correlation_id $correlation_id` preserves caller-supplied trace IDs or mints `$request_id`, paired with `proxy_hide_header X-Correlation-ID` to emit a single canonical header.
  - Enforces `Content-Security-Policy` (`default-src 'self'; script-src 'self'; object-src 'none'`), `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `server_tokens off`, `Cache-Control: no-cache` on `index.html`, and `public, max-age=31536000, immutable` on hashed bundles.

---

## 11. CI/CD Pipeline & Supply-Chain Governance

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request targeting `main` with `permissions: contents: read`, workflow concurrency cancellation, and **full commit-SHA pinned actions**:

1. **`hygiene-gate`:** Executes `bash scripts/check-hygiene.sh` (`<= 500 LOC/file`, 0 split SFC/JS files, Clean Architecture import checks).
2. **`verify-app`:** Runs `npm ci`, `npm run typecheck`, `npm run test:coverage` (enforcing `>= 90%` coverage thresholds + uploading V8 artifact), and `npm run build`.
3. **`container-security`:** Builds the hardened Alpine 3.24 Nginx image, starts it on a user-defined Docker bridge with `--read-only`, `--cap-drop=ALL`, and `--security-opt=no-new-privileges:true`, runs Playwright Chromium UAT + WCAG 2.1 AA (Light & Dark) + Edge Security assertions, and scans the OCI image with **Trivy** (`CRITICAL,HIGH`, `exit-code: 1`).

---

## 12. Repository Structure & Technology Stack

```text
postyard-frontend/
├── .github/workflows/ci.yml              # SHA-pinned hygiene, Vitest coverage, Playwright & Trivy CI
├── docs/
│   ├── ARCHITECTURE.md                   # Layer diagram & Nginx edge responsibilities
│   ├── IMPLEMENTATION_PLAN.md            # Phased execution checklist
│   ├── adr/ADR-004-*.md                  # Hardened Nginx Edge Proxy & Angular 22 Zoneless SFCs
│   └── screenshots/                      # Verified Light & Dark Chromium previews
├── e2e/
│   ├── acceptance.spec.ts                # Black-box UAT (SSE, idempotency, batch, DLQ, RFC 9457)
│   ├── accessibility-security.spec.ts    # WCAG 2.1 AA (Light & Dark), keyboard nav & edge headers
│   └── live-stack.spec.ts                # Live containerized integration vs backend + Mailpit
├── nginx/
│   ├── nginx.conf                        # server_tokens off, correlation_id map, /tmp pid
│   ├── security-headers.conf             # Shared CSP, Permissions-Policy, X-Correlation-ID
│   └── default.conf                      # Dynamic DNS resolver, rate limit, zero-buffer SSE, caching
├── scripts/
│   ├── check-hygiene.sh                  # <= 500 LOC, 0 split files, Clean Architecture gate
│   └── verify-e2e.sh                     # Live curl/SSE/RFC 9457/idempotency/Mailpit proof
├── src/
│   ├── index.html                        # Minimal SPA entry shell
│   ├── main.ts                           # Zoneless bootstrapApplication
│   └── app/
│       ├── app.ts / app.config.ts / app.routes.ts
│       ├── domain/                       # models/ + utils/ (pure TypeScript)
│       ├── application/                  # ports/ + store/ (Signal store)
│       ├── infrastructure/               # http/ (RFC 9457) + sse/ (jittered EventSource)
│       └── presentation/console/         # ConsolePage + 6 decoupled SFC widgets
├── Dockerfile                            # Multi-stage node:22-alpine -> alpine:3.24 + nginx 1.30
├── compose.yaml                          # Hardened edge container attaching to postyard_edge_net
├── proxy.conf.json                       # Local Angular dev proxy (/api & /api/events -> :8080)
└── playwright.config.ts                  # Chromium test runner (local dev or containerized edge)
```

| Layer | Technology | Version |
|---|---|---|
| **Framework** | Angular (Zoneless + Signals + Standalone) | `^22.1.2` |
| **Language** | TypeScript (`strict`, `strictTemplates`) | `~6.0.2` |
| **Reactive Streams** | RxJS | `~7.8.0` |
| **Unit & Coverage** | Vitest + `@vitest/coverage-v8` + `jsdom` | `^5.1.2` |
| **E2E & Accessibility** | Playwright + `@axe-core/playwright` | `^1.66.1` / `^4.14.1` |
| **Edge Runtime** | Alpine `3.24` + patched `nginx 1.30.9-r0` | Non-root `UID 1001` |

---

## 13. Getting Started, Scripts & Live Integration

### Full Stack via Docker Compose V2 (Recommended)

```bash
# 1. Start postyard-backend first (creates shared network `postyard_edge_net`)
# In ../Projetos Java/postyard-backend:
docker compose up --build --scale delivery-worker=3

# 2. Start postyard-frontend behind the hardened Nginx reverse proxy
docker compose up --build

# 3. Open the live console and Mailpit inbox
# Console: http://localhost:8088
# Mailpit: http://localhost:8025
```

### Local Development & Verification Commands

```bash
npm ci                     # Install dependencies
npm start                  # Dev server at http://localhost:4200 (/api -> localhost:8080)
bash scripts/check-hygiene.sh
npm run typecheck          # Strict tsc on app and spec configs
npm run test:coverage      # 67 Vitest specs + enforced V8 coverage thresholds
npm run build              # Production Angular 22 bundle
npm run test:e2e           # Playwright Chromium UAT & WCAG 2.1 AA (Light + Dark)

# Live containerized proof against running postyard-backend (--scale delivery-worker=3)
bash scripts/verify-e2e.sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:8088 PLAYWRIGHT_CHECK_EDGE_HEADERS=true PLAYWRIGHT_LIVE_STACK=true npx playwright test
```

| Environment Variable | Default | Purpose |
|---|---|---|
| `FRONTEND_PORT` | `8088` | Host port mapped to container `:8080` in `compose.yaml` |
| `PLAYWRIGHT_BASE_URL` | `http://127.0.0.1:4200` | Overrides Playwright target (e.g., `http://127.0.0.1:8088` for Nginx container) |
| `PLAYWRIGHT_CHECK_EDGE_HEADERS` | `false` | Enables Nginx CSP, security, correlation, and cache header assertions |
| `PLAYWRIGHT_LIVE_STACK` | `false` | Enables live end-to-end backend + Mailpit + DLQ replay test (`e2e/live-stack.spec.ts`) |
| `MAILPIT_URL` | `http://127.0.0.1:8025` | Mailpit HTTP API endpoint verified by `verify-e2e.sh` and `live-stack.spec.ts` |

---

## 14. Architectural Decisions & Deliberate Scope

- **Why Angular Signals + `DispatchStore` instead of NgRx?** Eliminates reducer/effect boilerplate for a focused observability console while retaining strict Clean Architecture ports and `switchMap`-safe RxJS orchestration.
- **Why SSE (`/api/events`) instead of WebSockets?** Worker telemetry and message state transitions flow strictly server -> browser; native `EventSource` proxies cleanly over HTTP/1.1 with zero extra broker protocol.
- **Why `alpine:3.24` + patched `nginx` (`UID 1001`) instead of `nginxinc/nginx-unprivileged`?** Eliminated upstream base-image CVEs (achieving `0` Trivy findings), avoided Alpine `klogd` UID collisions, and shrank the runtime image from `74.1 MB` to `27.4 MB`.
- **Why 100% TypeScript Single-File Components capped at 500 LOC?** Forces cohesive, single-responsibility widgets (`StatusFilterTabsComponent`, `AttemptAuditDrawerComponent`) and keeps template, styles, and reactive logic reviewable in one file.

---

## 15. Quality Gate Summary & Documentation

```text
========================================================================
                 POSTYARD FRONTEND - QUALITY GATE SUMMARY
========================================================================
  HYGIENE & ARCH GATE:  <= 500 LOC/FILE | 0 SPLIT FILES | CLEAN ARCH OK
  TYPESCRIPT STRICT:    0 ERRORS (APP + SPEC)
  VITEST SUITE:         14 / 14 SUITES | 67 / 67 TESTS PASSING
  V8 COVERAGE:          96.74% STMTS | 92.28% BRANCHES | 97.05% LINES
  PRODUCTION BUNDLE:    368.27 KB RAW | 92.68 KB TRANSFER | 0 WARNINGS
  PLAYWRIGHT + AXE:     10 / 10 PASSING | 0 WCAG 2.1 AA VIOLATIONS (L/D)
  CONTAINER & TRIVY:    27.4 MB ALPINE 3.24 (UID 1001) | 0 CRIT/HIGH CVE
========================================================================
```

### Additional Documentation & ADRs
- [Architecture Specification](docs/ARCHITECTURE.md)
- [Pragmatic Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [ADR-004: Hardened Nginx Edge Proxy & Angular 22 Zoneless TypeScript SFCs](docs/adr/ADR-004-nginx-edge-proxy-and-zoneless-sse.md)

### Author
Developed by **Yuri Vieira** ([@DevYuriVieira](https://github.com/DevYuriVieira)).
