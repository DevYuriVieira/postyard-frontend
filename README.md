# Postyard Frontend

<div align="center">

[![Postyard Frontend CI](https://github.com/DevYuriVieira/postyard-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/DevYuriVieira/postyard-frontend/actions/workflows/ci.yml)
[![Angular 22](https://img.shields.io/badge/Angular-22.1%20Zoneless-DD0031?logo=angular&logoColor=white)](https://angular.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0%20Strict%20SFCs-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Clean Architecture](https://img.shields.io/badge/Clean%20Architecture-CI%20Enforced-111111)](#en-5-clean-architecture)
[![Vitest](https://img.shields.io/badge/Vitest-14%20Suites%20%7C%2067%20Passing-6E9F18?logo=vitest&logoColor=white)](#en-13-testing-pyramid)
[![Coverage](https://img.shields.io/badge/Coverage-96.74%25%20Stmts%20%7C%2097.05%25%20Lines-brightgreen)](#en-13-testing-pyramid)
[![Playwright](https://img.shields.io/badge/Playwright-UAT%20%7C%20Axe%20WCAG%20%7C%20Live%20E2E-2EAD33?logo=playwright&logoColor=white)](#en-13-testing-pyramid)
[![WCAG 2.1 AA](https://img.shields.io/badge/WCAG%202.1%20AA-0%20Violations%20(Light%20%26%20Dark)-005A9C)](#en-10-design-system-a11y)
[![Bundle Budget](https://img.shields.io/badge/Initial%20Bundle-92.68%20KB%20Transfer-141517)](#en-21-appendix-b)
[![Nginx Edge](https://img.shields.io/badge/Nginx-1.30.9%20Alpine%203.24%20(UID%201001)-009639?logo=nginx&logoColor=white)](#en-14-edge-containerization)
[![Trivy](https://img.shields.io/badge/Trivy-0%20CRITICAL%2FHIGH%20CVEs-1904DA?logo=aquasecurity&logoColor=white)](#en-15-cicd-governance)

**Real-Time Asynchronous Email Dispatch & Scalable Worker Observability Console**<br>
*An Angular 22 Single Page Application authored as 100% TypeScript Single-File Components (Zoneless Signals, OnPush, Clean Architecture) behind a hardened non-root Alpine 3.24 + Nginx 1.30 reverse proxy with zero-buffer SSE, dynamic Docker DNS resolution, edge rate limiting, canonical `X-Correlation-ID` tracing, RFC 9457 ProblemDetail alerts, configurable 1..100 batch dispatch, monochrome Light/Night Mode, and one-click Dead-Letter Queue replay.*

Companion back-end repository: **[postyard-backend](https://github.com/DevYuriVieira/postyard-backend)** (Java 21 · Spring Boot 4.2.1 Event-Driven Microservices: `dispatch-api` + scaled `delivery-worker` · PostgreSQL 17 Transactional Outbox · Redis 7 Streams · Mailpit · 3 Isolated Docker Networks)

[🇺🇸 English](#-english) &nbsp;•&nbsp; [🇧🇷 Português](#-português)

</div>

---

## Visual Preview

<p align="center">
  <img src="docs/screenshots/console-light.png" alt="Postyard Observability Console - Monochrome Light Mode" width="49%" />
  <img src="docs/screenshots/console-dark.png" alt="Postyard Observability Console - Monochrome Night Mode" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/console-mobile.png" alt="Postyard Observability Console - Mobile 390px (0px overflow)" width="260" />
</p>

---

<a name="-english"></a>
# 🇺🇸 English

## Executive Engineering Summary

| Engineering Area | Implementation in Postyard Frontend |
|---|---|
| **Framework & Reactivity** | **Angular 22.1** (`provideZonelessChangeDetection`, standalone components, native Signals + `computed()`, `ChangeDetectionStrategy.OnPush`, Typed Reactive Forms, `HttpClient(withFetch())`) |
| **100% TypeScript SFC Discipline** | Every Angular component declares inline `template` and inline `styles` inside `.ts` files, shipping **zero** split `.html`, `.css`, `.scss`, `.sass`, `.less`, or `.js`/`.mjs`/`.cjs` files (only bundler-required `src/index.html`) |
| **Clean Architecture & LOC Gate** | Strict inward layers (`domain` <- `application` <- `infrastructure` / `presentation`) plus `<= 500 LOC/file` cap mechanically verified in CI by [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh) |
| **Real-Time Telemetry (SSE)** | Named `EventSource` stream (`/api/events`) handling `CONNECTED`, `HEARTBEAT`, and all 6 dispatch lifecycle events with **equal-jitter exponential reconnect backoff**, debounced burst coalescing (`150 ms`), and monotonic state transitions mirroring `dispatch-api` |
| **Store Concurrency & Tab Efficiency** | `switchMap`-cancelled load pipelines (`messageLoad$`, `detailLoad$`, `clusterLoad$`), isolated cluster degraded telemetry badge, and Page Visibility API polling pause/resume (`visibilitychange`) |
| **Dispatch, Idempotency & Replay UX** | Single dispatch with UUID `Idempotency-Key` generator and `200 X-Idempotency-Replayed` deduplication banner, configurable **`1..100` batch size selector** (default `30`), `simulateFailure` toggle, expandable per-attempt SMTP audit drawer, one-click Trace ID copy, and **Replay DLQ** |
| **RFC 9457 Error Normalization** | [`problem-detail.mapper.ts`](src/app/infrastructure/http/problem-detail.mapper.ts) normalizes Spring Boot `ProblemDetail` (`400` field errors, `404`, `409 currentStatus`, `422 idempotencyKey`), Nginx `429` rate limits, `502/503/504` gateway errors, and offline network errors |
| **Monochrome Design System & Night Mode** | Restraint-driven **monochrome Light & Night Mode** (`data-theme` persisted in `localStorage` with `prefers-color-scheme` fallback and native `color-scheme`), `tabular-nums` counters, and **0 WCAG 2.1 AA violations** verified by `@axe-core/playwright` in both themes |
| **Accessibility (WCAG 2.1 AA)** | WAI-ARIA 1.2 roving-tabindex status filter (`ArrowRight`, `ArrowLeft`, `Home`, `End`), `role="tabpanel"` + `aria-labelledby`, `role="alert"` / `role="status"` live regions, `aria-invalid` + `aria-describedby` form validation, and `scope="col"` table semantics |
| **Hardened Edge Container** | Multi-stage `node:22-alpine` -> **`alpine:3.24` + patched `nginx 1.30.9-r0`** (`27.4 MB`, dedicated `UID/GID 1001:1001` `postyard`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, **0 CRITICAL/HIGH Trivy CVEs**) |
| **Nginx Reverse Proxy & Security** | Dynamic Docker DNS (`resolver 127.0.0.11 valid=10s`, `resolver_timeout 2s`), `limit_req_zone` (`20r/s`, burst `40`), `client_max_body_size 128k`, zero-buffer SSE (`/api/events`), canonical `X-Correlation-ID` preservation without header duplication, strict `CSP`, `Permissions-Policy`, and `no-cache` vs `immutable` asset caching |
| **Automated Testing Pyramid** | **14 Vitest suites / 67 passing tests** (`96.74%` statements, `92.28%` branches, `86.20%` functions, `97.05%` lines with enforced CI thresholds in `angular.json`) + **11 Playwright Chromium specs** (UAT, Light/Dark WCAG 2.1 AA, Edge Headers, and live backend + Mailpit E2E) |
| **Supply-Chain CI/CD Pipeline** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) with full commit-SHA pinned GitHub Actions (`checkout`, `setup-node`, `upload-artifact`, `trivy-action`), `hygiene-gate`, `verify-app`, hardened container Playwright execution, and Trivy OCI scan |

---

## Table of Contents

<details open>
<summary><b>Click to expand / collapse full table of contents (27 sections)</b></summary>

### Part I: Vision, Modernization, Architecture & Domain
- [1. Overview & Engineering Standards](#en-1-overview)
- [2. Origin & Modernization Reference (Cod3r 2017 -> Postyard 2026)](#en-2-modernization)
- [3. Core Capabilities & Operator Workflows](#en-3-capabilities)
- [4. System, Edge Proxy & Real-Time Architecture](#en-4-system-architecture)
- [5. Clean Architecture & CI Hygiene Gate](#en-5-clean-architecture)
- [6. Domain Model, TypeScript Contracts & Monotonic State Machine](#en-6-domain-model)

### Part II: Concurrency, Real-Time SSE, Contracts, Design System & Resilience
- [7. Signal Store Concurrency, switchMap Cancellation & Page Visibility](#en-7-store-concurrency)
- [8. Real-Time SSE Lifecycle & Equal-Jitter Reconnect Backoff](#en-8-sse-lifecycle)
- [9. Backend REST Contract, Idempotency-Key & RFC 9457 Error Classification](#en-9-api-contract)
- [10. Monochrome Design System, Night Mode & WCAG 2.1 AA Compliance](#en-10-design-system-a11y)
- [11. Client Failure Scenarios & Resilience Matrix](#en-11-failure-matrix)
- [12. End-to-End Dispatch, Audit & DLQ Replay Journey](#en-12-e2e-journey)

### Part III: Testing Pyramid, Hardened Edge, CI/CD, Stack & Operations
- [13. Automated Testing Pyramid (Vitest & Playwright)](#en-13-testing-pyramid)
- [14. Edge Containerization & Hardened Non-Root Nginx](#en-14-edge-containerization)
- [15. CI/CD Pipeline & Supply-Chain Governance](#en-15-cicd-governance)
- [16. Repository Structure & Complete Technology Stack](#en-16-structure-stack)
- [17. Getting Started, Scripts, Live E2E & Environment Variables](#en-17-getting-started)
- [18. Architectural Decisions & Deliberate Scope (Anti-Overengineering)](#en-18-decisions)
- [19. Operational SRE Runbooks & Troubleshooting](#en-19-runbooks)

### Part IV: Technical Appendices (A - E)
- [20. Technical Appendix A: Complete 14-Suite Vitest Catalog & 3 Playwright Specs](#en-20-appendix-a)
- [21. Technical Appendix B: Design System Tokens, WAI-ARIA Matrix & Bundle Budgets](#en-21-appendix-b)
- [22. Technical Appendix C: Hardened Edge Blueprint (Dockerfile, Nginx & Compose)](#en-22-appendix-c)
- [23. Technical Appendix D: Hygiene Gate (check-hygiene.sh) & Live E2E Script (verify-e2e.sh)](#en-23-appendix-d)
- [24. Technical Appendix E: Quality Gate Summary, Documentation, Roadmap & Author](#en-24-appendix-e)
- [25. Technical Appendix F: Store, SSE Adapter & Error Mapper Source Excerpts](#en-25-appendix-f)
- [26. Technical Appendix G: CI Workflow, Coverage Gate & Playwright Runner Blueprint](#en-26-appendix-g)
- [27. Technical Appendix H: Production Checklist & Responsive Verification Matrix](#en-27-appendix-h)

</details>

---

<a id="en-1-overview"></a>
## 1. Overview & Engineering Standards

**Postyard Frontend** is the live dispatch and worker observability console for the **Postyard** asynchronous email platform. It lets operators compose single or batch email dispatches (`1..100` messages), enforce duplicate-safe ingestion with `Idempotency-Key`, trigger deterministic SMTP delivery failures to observe Full-Jitter exponential backoff retries, inspect per-attempt SMTP audit trails across horizontally scaled `delivery-worker` containers, replay `DEAD_LETTER` messages in one click, and verify real delivered emails in **Mailpit** (`:8025`).

Five strict engineering standards govern every file in this repository:
1. **100% English Codebase & Operations:** Code, types, UI copy, routes, tests, commits, pull requests, and engineering docs follow clean technical English.
2. **100% TypeScript Single-File Components (SFCs):** Every Angular 22 component declares inline `template` and inline `styles` inside `.ts` files with **zero** split `.html`, `.css`, `.scss`, or `.js`/`.mjs` files for components, styles, or scripts (keeping only the minimal bundler-required `src/index.html`).
3. **Mechanically Enforced Clean Architecture:** Strict inward import boundaries (`domain` <- `application` <- `infrastructure` / `presentation`) are verified on every push by [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh).
4. **Hard 500-LOC File Cap:** Every source, test, Nginx, Docker, script, and workflow file must remain `<= 500` lines (`wc -l`), forcing cohesive single-responsibility decomposition.
5. **Minimal Comments:** Code is written to be self-documenting; comments are reserved strictly for non-obvious invariants (such as SSE named-event semantics, equal-jitter backoff bounds, monotonic state guards, and Docker embedded DNS re-resolution).

---

<a id="en-2-modernization"></a>
## 2. Origin & Modernization Reference (Cod3r 2017 -> Postyard 2026)

Postyard was inspired by **Chapter 6 (Multi-Container Email Sender with Nginx Reverse Proxy & Workers)** from the classic **Curso de Docker** by **Cod3r** (*Juracy Filho & Leonardo Leitão*, v1.0, 2017). Rather than replicating a 2017 static `<form>` served by root `nginx:1.13`, Postyard re-engineers the edge reverse proxy and operator console for 2026 production practices without overengineering:

| Dimension | Original Cod3r Course (2017) | Postyard Frontend Modernization (2026) |
|---|---|---|
| **UI Framework & State** | Plain static HTML `<form>` | **Angular 22** (`provideZonelessChangeDetection`, Signals, `OnPush`, Typed Reactive Forms, **100% TypeScript SFCs**) |
| **Architectural Boundaries** | Single unstructured file | **Clean Architecture** (`domain`, `application`, `infrastructure`, `presentation`) mechanically gated in CI |
| **Dispatch Workflows** | Basic single form post | Single dispatch with `Idempotency-Key` deduplication + configurable **`1..100` batch fan-out** + `simulateFailure` toggle + one-click **Replay DLQ** |
| **Live Cluster Telemetry** | Manual `docker logs` inspection | Zero-buffer **SSE (`/api/events`)**, live scaled `delivery-worker` heartbeat cards with stale detection, KPI strip, and per-attempt SMTP audit drawer |
| **Error & Trace Handling** | Unstructured HTTP status codes | **RFC 9457 `ProblemDetail`** structured banners (`400`/`404`/`409`/`422`), Nginx `429` mapping, canonical `X-Correlation-ID` propagation, and one-click Trace ID copy |
| **Edge Proxy & Container Security** | `nginx:1.13` running as `root` | Hardened **`alpine:3.24` + `nginx 1.30.9-r0`** (`27.4 MB`, `UID 1001:1001`, `read_only`, `cap_drop: [ALL]`, dynamic Docker DNS `127.0.0.11`, rate limiting, CSP, **0 Trivy CVEs**) |
| **Design System & Accessibility** | None | Strict monochrome **Light & Night Mode**, WAI-ARIA 1.2 roving tablist, **0 WCAG 2.1 AA violations** (`@axe-core/playwright`) in both themes |
| **Automated Verification** | Manual browser test | **67 Vitest specs** (`96.74%` stmts with enforced thresholds) + **11 Playwright specs** + `scripts/verify-e2e.sh` + SHA-pinned GitHub Actions CI + Trivy scan |

---

<a id="en-3-capabilities"></a>
## 3. Core Capabilities & Operator Workflows

1. **Unified Telemetry & KPI Strip (`QueueMetricsComponent`):** Displays live Pending (`queued + processing + jobsStreamLength`), Retrying (`retryScheduledCount` + Redis ZSET backoff depth), Sent (`SMTP 250 OK`), Dead-Letter (`deadLetterCount` + DLQ stream length), and a dynamic Mailpit Inbox link (`http://<host>:8025`) formatted with `tabular-nums`.
2. **Dispatch Composer with `1..100` Batch Selector (`ComposeFormComponent`):** Typed Reactive Form aligned to `dispatch-api` validation boundaries (`recipient <= 245`, `subject <= 180`, `body <= 10,000`, `idempotencyKey <= 128`, `batchCount 1..100`). Includes UUID `Idempotency-Key` generate/clear buttons, a `simulateFailure` toggle to drive messages through Full-Jitter retries into `DEAD_LETTER`, and a segmented `[ 30 | Dispatch 30-Email Batch ]` control that validates independently of single-email dispatch.
3. **Scaled Delivery Worker Rack (`WorkerStripComponent`):** Renders every active `delivery-worker` container hostname (`docker compose up --scale delivery-worker=3`), processed email count, start time, and last heartbeat timestamp. A visibility-aware zoneless interval (`3 s`) evaluates staleness (`> 12 s` -> `STALE`) even when backend polling degrades.
4. **Delivery Ledger & Per-Attempt SMTP Audit Trail (`MessageTableComponent`, `StatusFilterTabsComponent`, `AttemptAuditDrawerComponent`):** WAI-ARIA 1.2 keyboard-navigable status tabs (`All`, `QUEUED`, `PROCESSING`, `RETRY SCHEDULED`, `SENT`, `DEAD LETTER`), one-click `X-Correlation-ID` clipboard copy with temporary `Copied!` feedback, server-side pagination, expandable per-attempt SMTP audit trail (`attemptNumber`, `outcome`, `workerId`, `durationMs`, `correlationId`, `errorMessage`), and one-click **Replay DLQ**.
5. **Monochrome Light & Night Mode (`App`):** Topbar theme switcher toggling `data-theme="light" | "dark"` on `document.documentElement`, persisting to `localStorage` (`postyard:theme`) with defensive `try/catch` guards and `prefers-color-scheme: dark` detection on first load.

---

<a id="en-4-system-architecture"></a>
## 4. System, Edge Proxy & Real-Time Architecture

```mermaid
flowchart LR
  subgraph Client ["Browser (Angular 22 Zoneless SPA)"]
    Shell["App Shell\n(Light/Dark Tokens + RouterOutlet)"]
    Page["ConsolePage\n(Telemetry Strip + Alerts + Workspace)"]
    Widgets["Presentational SFCs\n(QueueMetrics · ComposeForm · WorkerStrip · Ledger)"]
    Store["DispatchStore\n(Signals + switchMap Loads + 150ms SSE Debounce)"]
    Http["DispatchHttpAdapter\n(HttpClient fetch + RFC 9457 Mapper)"]
    Sse["DispatchSseAdapter\n(Named EventSource + Equal-Jitter Backoff)"]
    Shell --> Page --> Widgets
    Page --> Store
    Store --> Http
    Store --> Sse
  end

  subgraph Edge ["Hardened Nginx Edge Proxy (:8088 -> :8080, UID 1001)"]
    Static["Static SPA Assets\n(CSP + Permissions-Policy + immutable / no-cache)"]
    ApiProxy["/api/* Proxy\n(20r/s burst 40 · 128k cap · 127.0.0.11 DNS)"]
    SseProxy["/api/events Proxy\n(proxy_buffering off · HTTP/1.1 · 3600s)"]
  end

  subgraph Backend ["postyard-backend (postyard_edge_net)"]
    API["dispatch-api:8080\n(Java 21 · Spring Boot 4.2.1 · Outbox)"]
    Workers["delivery-worker (x3)\n(Redis 7 Streams + Mailpit SMTP)"]
    Mailpit["Mailpit Inbox UI (:8025)"]
  end

  Shell -->|"GET / & hashed JS"| Static
  Http -->|"/api/messages, /batch, /replay, /workers"| ApiProxy --> API
  Sse -->|"GET /api/events"| SseProxy --> API
  API <--> Workers --> Mailpit
  Client -.->|"Inspect Delivered Emails"| Mailpit
```

---

<a id="en-5-clean-architecture"></a>
## 5. Clean Architecture & CI Hygiene Gate

Dependencies point strictly inward toward `domain/` and are enforced mechanically on every commit and CI run via [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh):

```text
      ┌──────────────────────────────────────────────────────────────┐
      │                src/app/presentation/console                  │
      │   ConsolePage + 6 decoupled presentational SFC components    │
      └──────────────────────────────┬───────────────────────────────┘
                                     │
      ┌──────────────────────────────▼───────────────────────────────┐
      │                    src/app/application                       │
      │   DispatchGatewayPort · DispatchStreamPort · DispatchStore   │
      └──────────────┬────────────────────────────────▲──────────────┘
                     │                                │ implements ports
                     │                 ┌──────────────┴──────────────┐
                     │                 │   src/app/infrastructure    │
                     │                 │ DispatchHttpAdapter         │
                     │                 │ toProblemDetailError        │
                     │                 │ DispatchSseAdapter          │
                     │                 └──────────────┬──────────────┘
                     ▼                                │
      ┌───────────────────────────────────────────────▼──────────────┐
      │                      src/app/domain                          │
      │   Message · Worker · ProblemDetailError · Monotonic Guard    │
      │   formatClockTime (Pure TypeScript, Zero Framework Imports)  │
      └──────────────────────────────────────────────────────────────┘
```

| Enforced Hygiene Gate | Rule Checked by `scripts/check-hygiene.sh` | Verified Status |
|---|---|---|
| **Max File Size** | Every code/config/CI file `<= 500` lines (`wc -l`) | **PASS** (max: `dispatch.store.ts` at `488` lines) |
| **Zero Split SFC/JS Files** | No `.html` (except `src/index.html`), `.css`, `.scss`, `.sass`, `.less`, `.js`, `.mjs`, `.cjs` | **PASS (`0` violations)** |
| **Pure Domain Layer** | `src/app/domain` cannot import `@angular/*`, `rxjs`, `@application/*`, `@infrastructure/*`, or `@presentation/*` | **PASS** |
| **Pure Application Layer** | `src/app/application` cannot import `@infrastructure/*`, `@presentation/*`, or `@angular/common/http` | **PASS** |
| **Dumb Widget Isolation** | `src/app/presentation/console/components` cannot import `@application/*` or `@infrastructure/*` | **PASS** |

---

<a id="en-6-domain-model"></a>
## 6. Domain Model, TypeScript Contracts & Monotonic State Machine

### 6.1 Domain Models & Ports (`src/app/domain/` & `src/app/application/ports/`)

```mermaid
classDiagram
    class Message {
        +string id
        +string correlationId
        +string idempotencyKey
        +string recipient
        +string subject
        +string body
        +boolean simulateFailure
        +MessageStatus status
        +number attemptCount
        +number maxAttempts
        +string workerId
        +string lastError
        +string nextRetryAt
        +string createdAt
        +string updatedAt
        +string sentAt
    }

    class DeliveryAttempt {
        +string id
        +number attemptNumber
        +string workerId
        +string correlationId
        +AttemptOutcome outcome
        +string errorMessage
        +number durationMs
        +string createdAt
    }

    class ActiveWorker {
        +string hostname
        +string startedAt
        +string lastBeatAt
        +number processedCount
    }

    class QueueMetrics {
        +number queuedCount
        +number processingCount
        +number retryScheduledCount
        +number sentCount
        +number deadLetterCount
        +number jobsStreamLength
        +number retryQueueSize
        +number dlqStreamLength
    }

    class ProblemDetailError {
        +string type
        +string title
        +number status
        +string detail
        +string instance
        +string correlationId
        +string timestamp
        +MessageStatus currentStatus
        +string idempotencyKey
        +Record errors
    }

    class DispatchGatewayPort {
        <<abstract>>
        +listMessages(query) Observable~MessagePage~
        +getMessageDetail(id) Observable~MessageDetail~
        +dispatchMessage(payload) Observable~DispatchMessageResult~
        +dispatchBatch(payload) Observable~BatchDispatchResult~
        +replayMessage(id) Observable~Message~
        +getClusterState() Observable~ClusterState~
    }

    class DispatchStreamPort {
        <<abstract>>
        +connect() Observable~SseStreamPacket~
    }

    Message "1" *-- "0..*" DeliveryAttempt : audit log
    DispatchGatewayPort ..> Message : manages
    DispatchGatewayPort ..> ActiveWorker : queries
    DispatchGatewayPort ..> QueueMetrics : queries
    DispatchGatewayPort ..> ProblemDetailError : normalizes failures
```

### 6.2 Client-Side Monotonic Transition Guard (`canTransitionMonotonically`)

Because `delivery-worker` executes **at-least-once** delivery over Redis 7 Streams (`XREADGROUP` + `XAUTOCLAIM`), out-of-order SSE events can arrive at the browser. [`message.model.ts`](src/app/domain/models/message.model.ts#L103-L120) mirrors the exact domain invariant enforced by `dispatch-api`:

```mermaid
stateDiagram-v2
    [*] --> QUEUED : POST /api/messages or /batch
    QUEUED --> PROCESSING : Worker picks up stream job
    PROCESSING --> SENT : SMTP 250 OK (Terminal - No Regressions Allowed)
    PROCESSING --> RETRY_SCHEDULED : Transient failure (attempt < maxAttempts)
    RETRY_SCHEDULED --> QUEUED : Retry promoter promotes due ZSET job
    PROCESSING --> DEAD_LETTER : Retries exhausted (attempt >= maxAttempts)
    DEAD_LETTER --> QUEUED : Operator clicks Replay DLQ (POST /replay)
    SENT --> [*]
```

---

<a id="en-7-store-concurrency"></a>
## 7. Signal Store Concurrency, `switchMap` Cancellation & Page Visibility

[`DispatchStore`](src/app/application/store/dispatch.store.ts) coordinates all remote reads, mutations, and live SSE reconciliation using Angular Signals (`signal`, `computed`) and RxJS streams without NgRx ceremony:

1. **Separated Pipeline vs. Session Lifecycles:**
   - `pipelineSubscriptions` owns the three `switchMap`-backed query subjects (`messageLoad$`, `detailLoad$`, `clusterLoad$`) and stays active until injector destruction (`DestroyRef`), ensuring rapid filter/page/detail clicks cancel superseded HTTP calls cleanly and remain functional even if `disconnect()` is called.
   - `sessionSubscriptions` owns the active SSE connection, the `150 ms` SSE refresh debouncer, the `5 s` cluster polling interval, and the `visibilitychange` listener, allowing clean teardown on `ConsolePage.ngOnDestroy()`.
2. **Filtered Ledger Replenishment:** When an operator is viewing a filtered tab (e.g., `QUEUED` or `DEAD LETTER`) and an SSE event transitions a visible row out of that filter, `filteredMessages` hides the stale row immediately while `sseRefreshTrigger$` triggers a single debounced page reload after `150 ms` to backfill rows from the server.
3. **Degraded Telemetry Isolation:** Background cluster polling failures toggle `isClusterDegraded` (`Cluster telemetry degraded` badge) without overwriting user-visible dispatch or replay feedback banners.
4. **Page Visibility Pause & Sync:** When `document.visibilityState === 'hidden'`, both the `5 s` cluster polling loop and `WorkerStripComponent`'s `3 s` staleness tick pause automatically; returning to the tab immediately reconciles both cluster metrics and the active message page.

---

<a id="en-8-sse-lifecycle"></a>
## 8. Real-Time SSE Lifecycle & Equal-Jitter Reconnect Backoff

`dispatch-api` emits **named Server-Sent Events** (`CONNECTED`, `HEARTBEAT`, `MESSAGE_QUEUED`, `MESSAGE_PROCESSING`, `MESSAGE_RETRY_SCHEDULED`, `MESSAGE_SENT`, `MESSAGE_DEAD_LETTER`, `MESSAGE_REPLAYED`), which do not fire the browser's default `onmessage` handler. [`DispatchSseAdapter`](src/app/infrastructure/sse/dispatch-sse.adapter.ts) registers explicit listeners for every event type, guards against malformed JSON payloads, and applies **Equal-Jitter Exponential Backoff** on disconnects to prevent synchronized reconnect storms across operator tabs:

$$\text{delay}(n) = \text{round}\!\left(\frac{C_n}{2} + u \cdot \frac{C_n}{2}\right), \quad C_n = \min\!\left(\text{maxDelayMs},\; \text{baseDelayMs} \cdot 2^{n}\right), \quad u \in [0, 1]$$

With default parameters `baseDelayMs = 1000 ms` and `maxDelayMs = 15000 ms`, reconnect attempts stay strictly bounded in `[C_n / 2, C_n]` and reset `n = 0` immediately upon receiving `CONNECTED` or `HEARTBEAT`.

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
  SSE-->>Store: packet { kind: CONNECTED } (attempt = 0)
  API-->>SSE: event: MESSAGE_SENT { messageId, status, attemptCount, workerId }
  SSE-->>Store: packet { kind: DISPATCH_EVENT }
  Store->>Store: canTransitionMonotonically(current, next, attempts)
  Store->>Store: debounceTime(150ms) -> refreshClusterState + filtered list sync
  alt Stream drops or dispatch-api restarts
    Nginx--xSSE: onerror
    SSE-->>Store: STATE_CHANGE (RECONNECTING)
    SSE->>SSE: computeJitteredBackoffMs() in [ceiling/2, ceiling]
    SSE->>Nginx: Reconnect -> Nginx re-resolves dispatch-api via 127.0.0.11
  end
```

---

<a id="en-9-api-contract"></a>
## 9. Backend REST Contract, `Idempotency-Key` & RFC 9457 Error Classification

### 9.1 Typed Gateway Contract (`DispatchHttpAdapter`)

| Method & Endpoint | Adapter Method | Request / Response Semantics |
|---|---|---|
| `GET /api/messages` | `listMessages({ status, page, size })` | Optional `status` enum, `page` (`0`-indexed), `size` (`20`); returns `MessagePage` |
| `GET /api/messages/{id}` | `getMessageDetail(id)` | URL-encoded `id`; returns `MessageDetail` (`message` + ordered `attempts[]`) |
| `POST /api/messages` | `dispatchMessage(payload)` | Sends optional `Idempotency-Key` header; inspects `X-Idempotency-Replayed: true` (`200 OK` vs `202 Accepted`) |
| `POST /api/messages/batch` | `dispatchBatch(payload)` | Sends `{ recipient, subject, body, count (1..100), simulateFailure }`; returns `BatchDispatchResult` (`202 Accepted`) |
| `POST /api/messages/{id}/replay` | `replayMessage(id)` | Re-enqueues a `DEAD_LETTER` message via transactional outbox (`202 Accepted`) |
| `GET /api/workers` | `getClusterState()` | Returns active `delivery-worker` replicas + `QueueMetrics` |
| `GET /api/events` | `DispatchSseAdapter.connect()` | Named SSE stream (`CONNECTED`, `HEARTBEAT`, and 6 `MESSAGE_*` events) |

### 9.2 RFC 9457 & Edge Error Mapping (`toProblemDetailError`)

| HTTP / Failure Condition | Source | Mapped `ProblemDetailError` Behavior |
|---|---|---|
| `status: 0` (Offline / CORS / DNS) | Browser `fetch` | `urn:postyard:error:network` (`Service Unavailable`) with `X-Correlation-ID` header fallback |
| `400 Bad Request` | Spring `GlobalExceptionHandler` | `urn:postyard:error:validation-failed` with structured `errors` field map rendered as a list |
| `404 Not Found` | Spring `GlobalExceptionHandler` | `urn:postyard:error:message-not-found` with `correlationId` |
| `409 Conflict` | Spring `GlobalExceptionHandler` | `urn:postyard:error:invalid-replay-state` preserving `currentStatus` |
| `422 Unprocessable Content` | Spring `GlobalExceptionHandler` | `urn:postyard:error:idempotency-key-payload-mismatch` preserving `idempotencyKey` |
| `429 Too Many Requests` | Nginx `limit_req_zone` | `Rate Limit Exceeded` with proxy guidance and Nginx `X-Correlation-ID` |
| `502` / `503` / `504` | Nginx upstream failure | `Gateway Unavailable` without exposing raw HTML error pages |

---

<a id="en-10-design-system-a11y"></a>
## 10. Monochrome Design System, Night Mode & WCAG 2.1 AA Compliance

Postyard uses a **restrained monochrome instrument aesthetic** inspired by production infrastructure consoles (Vercel, Resend, Stripe Workbench) with zero decorative pastel fills or glowing gradients:

- **Light Mode (`:root`):** Neutral paper canvas (`#fafafa`), pure white surfaces (`#ffffff`), subtle `#f5f5f5` inset trays, `#e5e5e5` hairlines, `#0a0a0a` primary ink, and solid `#0a0a0a` primary CTA.
- **Night Mode (`:root[data-theme="dark"]`):** True neutral charcoal (`#0a0a0a` canvas, `#121212` surfaces, `#1a1a1a` inset trays, `#242424` hairlines, `#f5f5f5` primary ink, and inverted `#f5f5f5` primary CTA) with zero blue-slate tint or neon accents.
- **Strict Signal Discipline:** Color appears exclusively on `6 px` status dots (`#15803d`/`#4ade80` healthy/sent, `#a16207`/`#fbbf24` retrying/stale) and actionable failure indicators (`#b91c1c`/`#f87171` for `DEAD_LETTER`, failed attempts, and `Replay DLQ`).
- **Zero External Fonts (Strict CSP):** Uses native OS sans-serif and monospace stacks so `Content-Security-Policy: font-src 'self'` remains unbroken and First Paint has zero font blocking.
- **WCAG 2.1 Level A & AA Verified (`@axe-core/playwright`):** Automated Chromium audits pass with **0 violations** in **both Light Mode and Night Mode**, including expanded audit drawers and active RFC 9457 error alerts.

---

<a id="en-11-failure-matrix"></a>
## 11. Client Failure Scenarios & Resilience Matrix

| # | Failure Scenario | Expected Behavior | Postyard Frontend Guarantee |
|---|---|---|---|
| **1** | **`dispatch-api` container restarts** | No permanent `502` caused by cached IP | Nginx `resolver 127.0.0.11 valid=10s` + `resolver_timeout 2s` re-resolves upstream dynamically |
| **2** | **Backend offline on page load** | Console remains usable with clear status | `toProblemDetailError` renders `Service Unavailable`; clears automatically on next SSE heartbeat or cluster sync |
| **3** | **Transient cluster poll error** | Active form/replay alert must not vanish | Isolated to `Cluster telemetry degraded` badge while preserving `lastFeedback` |
| **4** | **SSE disconnect / proxy idle timeout** | No reconnect storm or leaked `EventSource` | Equal-jitter exponential backoff (`1s..15s`) + deterministic `close()` on unsubscribe |
| **5** | **Out-of-order SSE event after `SENT`** | Delivered message must never regress | `canTransitionMonotonically` rejects transitions out of terminal `SENT` or with lower `attemptCount` |
| **6** | **Nginx rate limit exceeded (`429`)** | Actionable feedback with trace ID | Mapped to `Rate Limit Exceeded` reading Nginx `X-Correlation-ID` response header |
| **7** | **Duplicate `Idempotency-Key` (same payload)** | No duplicate row or inflated totals | Detects `200 OK` + `X-Idempotency-Replayed: true`, shows info banner, preserves `totalElements` |
| **8** | **Duplicate `Idempotency-Key` (different payload)** | Explain conflict clearly | Parses RFC 9457 `422` including `idempotencyKey`, `detail`, and `correlationId` |
| **9** | **Replay clicked on non-DLQ row (`409`)** | Explain invalid state transition | Renders `409 Invalid Replay State` preserving `currentStatus` and `correlationId` |
| **10** | **Invalid batch count (`0` or `101`)** | Must block batch without blocking single send | `onDispatchSingle()` validates single fields independently of `batchCount` |
| **11** | **Restricted `localStorage` (private mode)** | App must boot without throwing | `resolveInitialTheme` and `persistTheme` wrap storage access in defensive `try/catch` |
| **12** | **Operator switches browser tab** | Avoid wasted background traffic | Pauses `5 s` cluster polling and `3 s` stale clock while hidden; syncs immediately on return |

---

<a id="en-12-e2e-journey"></a>
## 12. End-to-End Dispatch, Audit & DLQ Replay Journey

```mermaid
sequenceDiagram
  autonumber
  actor Operator as Operator
  participant FE as Postyard Console (:8088)
  participant Nginx as Hardened Nginx Edge
  participant API as dispatch-api (:8080)
  participant Workers as delivery-worker (x3)
  participant Mailpit as Mailpit (:8025)

  Operator->>FE: Generates Idempotency-Key & clicks Dispatch Single Email
  FE->>Nginx: POST /api/messages (Idempotency-Key)
  Nginx->>API: Forward + canonical X-Correlation-ID
  API-->>FE: 202 Accepted (QUEUED) + SSE MESSAGE_QUEUED
  Operator->>FE: Clicks Dispatch Single Email again (same key)
  API-->>FE: 200 OK (X-Idempotency-Replayed: true) -> Info deduplication banner
  Workers->>Mailpit: Deliver SMTP email with deterministic Message-ID
  API-->>FE: SSE MESSAGE_SENT (workerId = delivery-worker-2)
  Operator->>FE: Clicks Audit Log -> GET /api/messages/{id}
  API-->>FE: Attempt #1 SENT (durationMs, correlationId)
  Operator->>FE: Enables Simulate SMTP failure & dispatches probe
  Workers-->>API: 3 Full-Jitter retries exhausted -> DEAD_LETTER
  API-->>FE: SSE MESSAGE_DEAD_LETTER
  Operator->>FE: Filters DEAD LETTER tab & clicks Replay DLQ
  FE->>Nginx: POST /api/messages/{id}/replay
  API-->>FE: 202 Accepted (QUEUED) -> Re-delivered by healthy worker
```

---

<a id="en-13-testing-pyramid"></a>
## 13. Automated Testing Pyramid (Vitest & Playwright)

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

| Test Layer | Tooling | Suites / Tests | Enforced Gate |
|---|---|---:|---|
| **Static Hygiene & Architecture** | `scripts/check-hygiene.sh` | 5 rules | `<= 500 LOC`, `0` split SFC/JS, Clean Architecture import checks |
| **Strict Static Typing** | `tsc --noEmit` (`app` + `spec`) | 2 configs | `0` errors (`strict`, `strictTemplates`, `noImplicitOverride`) |
| **White-Box & Black-Box Unit/Component** | Vitest 5 + `@vitest/coverage-v8` + `jsdom` | 14 suites / 67 tests | `stmts >= 90%`, `branches >= 85%`, `funcs >= 80%`, `lines >= 90%` |
| **Browser UAT & Non-Functional** | Playwright Chromium + `@axe-core/playwright` | 2 suites / 10 tests | `0` WCAG 2.1 AA violations (Light & Dark) + Nginx CSP/edge headers |
| **Live Containerized Integration** | `e2e/live-stack.spec.ts` + `scripts/verify-e2e.sh` | 1 spec + 6 curl probes | Real 3-worker cluster, SSE handshake, RFC 9457, idempotency, Mailpit, DLQ replay |

---

<a id="en-14-edge-containerization"></a>
## 14. Edge Containerization & Hardened Non-Root Nginx

```mermaid
graph TD
  Browser["Browser (Light / Night Mode)"] -->|"HTTP :8088 -> :8080"| Nginx["alpine:3.24 + nginx 1.30.9-r0\nUID 1001 · read_only · cap_drop ALL · 27.4 MB"]
  Nginx -->|"/*.js, /*.svg (1y immutable)"| Assets["Hashed Angular 22 Bundle (92.68 KB transfer)"]
  Nginx -->|"/ & /index.html (no-cache + CSP)"| Spa["SPA Fallback + Security Headers"]
  Nginx -->|"/api/* (20r/s burst 40 · 128k cap)"| API["dispatch-api:8080 (postyard_edge_net)"]
  Nginx -->|"/api/events (proxy_buffering off · 3600s)"| API
```

- **Zero-CVE Alpine Runtime:** Migrated from `nginxinc/nginx-unprivileged:1.27-alpine` (`74.1 MB`, vulnerable base packages) to `alpine:3.24` with `apk upgrade --no-cache && apk add --no-cache nginx` (`nginx-1.30.9-r0`), reducing final image size to **`27.4 MB`** with **`0` CRITICAL/HIGH Trivy findings**.
- **Dedicated `UID/GID 1001:1001` (`postyard`):** Avoids Alpine system UID collisions (such as `busybox` `klogd` taking `100:101`), paired with `read_only: true`, `tmpfs` mounts (`/tmp:mode=1777`, `/var/cache/nginx:uid=1001,gid=1001,mode=0755`), `cap_drop: [ALL]`, `no-new-privileges:true`, `mem_limit: 128m`, and `cpus: 0.5`.
- **Single Canonical `X-Correlation-ID`:** `map $http_x_correlation_id $correlation_id` preserves caller trace IDs or mints `$request_id`, while `proxy_hide_header X-Correlation-ID` prevents duplicated response headers between Nginx and Spring Boot.

---

<a id="en-15-cicd-governance"></a>
## 15. CI/CD Pipeline & Supply-Chain Governance

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) executes on every push and pull request targeting `main` under `permissions: contents: read`, concurrency cancellation, and **full 40-char commit-SHA pinned actions**:

```mermaid
flowchart LR
  Trigger["Push / PR to main"] --> Hygiene["hygiene-gate\ncheck-hygiene.sh"]
  Trigger --> Verify["verify-app\ntypecheck + test:coverage + ng build"]
  Hygiene --> Container["container-security\nDocker Build (Alpine 3.24 UID 1001)"]
  Verify --> Container
  Container --> PW["Playwright Chromium\nUAT + WCAG 2.1 AA (Light/Dark) + Edge Headers"]
  PW --> Trivy["Trivy OCI Scan\nCRITICAL,HIGH exit-code 1"]
```

---

<a id="en-16-structure-stack"></a>
## 16. Repository Structure & Complete Technology Stack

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
├── public/favicon.svg                    # Minimal monochrome SVG brand icon
├── src/
│   ├── index.html                        # Minimal SPA entry shell
│   ├── main.ts                           # Zoneless bootstrapApplication
│   └── app/
│       ├── app.ts / app.spec.ts          # Root shell, Light/Dark tokens & theme persistence
│       ├── app.config.ts                 # Zoneless + HttpClient(fetch) + DI port bindings
│       ├── app.routes.ts                 # Eager ConsolePage root route + wildcard fallback
│       ├── domain/                       # models/ + utils/ (pure TypeScript)
│       ├── application/                  # ports/ + store/ (Signal store)
│       ├── infrastructure/               # http/ (RFC 9457) + sse/ (jittered EventSource)
│       └── presentation/console/         # ConsolePage + 6 decoupled SFC widgets + specs
├── Dockerfile                            # Multi-stage node:22-alpine -> alpine:3.24 + nginx 1.30
├── compose.yaml                          # Hardened edge container attaching to postyard_edge_net
├── proxy.conf.json                       # Local Angular dev proxy (/api & /api/events -> :8080)
├── angular.json                          # Production budgets + enforced Vitest coverage thresholds
├── tsconfig*.json                        # Strict TypeScript 6.0 + Angular strictTemplates
└── playwright.config.ts                  # Chromium runner (local dev or containerized edge)
```

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Framework** | Angular (`@angular/core`, `forms`, `router`, `common`) | `^22.1.2` | Zoneless Signals, Standalone SFCs, Reactive Forms, `HttpClient(withFetch())` |
| **Language** | TypeScript | `~6.0.2` | Strict static typing (`strict`, `strictTemplates`, `noImplicitOverride`) |
| **Reactive Streams** | RxJS | `~7.8.0` | `switchMap` load cancellation, `debounceTime` SSE coalescing, polling |
| **Unit & Coverage** | Vitest + `@vitest/coverage-v8` + `jsdom` | `^5.1.2` / `^28.0.0` | 14 suites / 67 specs with enforced V8 coverage thresholds |
| **E2E & Accessibility** | Playwright + `@axe-core/playwright` | `^1.66.1` / `^4.14.1` | Chromium black-box UAT, WCAG 2.1 AA (Light & Dark), Edge Security, Live E2E |
| **Edge Runtime** | Alpine `3.24` + patched `nginx 1.30.9-r0` | Non-root `UID 1001` | `27.4 MB` read-only reverse proxy with `0` CRITICAL/HIGH Trivy CVEs |

---

<a id="en-17-getting-started"></a>
## 17. Getting Started, Scripts, Live E2E & Environment Variables

### Option A: Full Containerized Stack with `postyard-backend` (Recommended)

```bash
# 1. Start postyard-backend microservices first (creates shared network `postyard_edge_net`)
# In ../Projetos Java/postyard-backend:
docker compose up --build --scale delivery-worker=3

# 2. Start postyard-frontend behind the hardened Nginx reverse proxy
docker compose up --build

# 3. Open the live console and Mailpit inbox
# Console: http://localhost:8088
# Mailpit: http://localhost:8025
```

### Option B: Local Angular Dev Server & Full Verification Commands

```bash
npm ci                     # Install exact lockfile dependencies
npm start                  # Dev server at http://localhost:4200 (/api & /api/events -> :8080)
bash scripts/check-hygiene.sh
npm run typecheck          # Strict tsc on tsconfig.app.json + tsconfig.spec.json
npm run test:coverage      # 67 Vitest specs + V8 coverage thresholds
npm run build              # Production Angular 22 build (368.27 kB raw / 92.68 kB transfer)
npm run test:e2e           # Playwright Chromium UAT & WCAG 2.1 AA (Light + Dark)
npm run test:e2e:a11y      # Dedicated WCAG 2.1 AA + keyboard + edge headers suite
npm run test:all           # typecheck + test:coverage + test:e2e

# Live containerized integration proof against running postyard-backend (--scale delivery-worker=3)
bash scripts/verify-e2e.sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:8088 PLAYWRIGHT_CHECK_EDGE_HEADERS=true PLAYWRIGHT_LIVE_STACK=true npx playwright test
```

| Environment Variable | Default | Purpose |
|---|---|---|
| `FRONTEND_PORT` | `8088` | Host port mapped to container `:8080` in `compose.yaml` |
| `PLAYWRIGHT_BASE_URL` | `http://127.0.0.1:4200` | Points Playwright at a running container (e.g., `http://127.0.0.1:8088`) |
| `PLAYWRIGHT_CHECK_EDGE_HEADERS` | `false` | Enables Nginx CSP, security, correlation, and cache header assertions |
| `PLAYWRIGHT_LIVE_STACK` | `false` | Enables live backend + 3-worker + Mailpit + DLQ replay test (`e2e/live-stack.spec.ts`) |
| `MAILPIT_URL` | `http://127.0.0.1:8025` | Mailpit API endpoint verified by `scripts/verify-e2e.sh` and `e2e/live-stack.spec.ts` |
| `EXPECTED_WORKERS` | `3` | Minimum active `delivery-worker` replicas asserted by `scripts/verify-e2e.sh` |

---

<a id="en-18-decisions"></a>
## 18. Architectural Decisions & Deliberate Scope (Anti-Overengineering)

| Decision | Trade-Off & Engineering Rationale |
|---|---|
| **Angular Signals + `DispatchStore` instead of NgRx** | Eliminates action/reducer/effect boilerplate for a focused single-console domain while retaining Clean Architecture port abstraction and RxJS `switchMap` load cancellation. |
| **SSE (`/api/events`) instead of WebSockets** | Telemetry and message state transitions are strictly unidirectional (`server -> browser`); native `EventSource` works cleanly over HTTP/1.1 behind Nginx without STOMP or socket state brokers. |
| **Eager root `ConsolePage` route** | Because Postyard is a single-route observability console, eager loading removes an unnecessary lazy-chunk waterfall on First Load while keeping total transfer size at `92.68 KB`. |
| **`alpine:3.24` + patched `nginx` (`UID 1001`) instead of `nginx-unprivileged`** | Eliminated base-image Trivy CVEs (`0` CRITICAL/HIGH), avoided Alpine `klogd` UID `100:101` collisions, and reduced runtime image size from `74.1 MB` to `27.4 MB`. |
| **100% TypeScript SFCs + `<= 500 LOC/file`** | Forces natural decomposition (`StatusFilterTabsComponent`, `AttemptAuditDrawerComponent`) and keeps template, styles, and state immediately reviewable in one file. |

---

<a id="en-19-runbooks"></a>
## 19. Operational SRE Runbooks & Troubleshooting

- **Console shows `SSE Stream: RECONNECTING` or `Cluster telemetry degraded`:**
  - Verify `postyard-backend` is running on the shared `postyard_edge_net` network (`docker network inspect postyard_edge_net`).
  - Confirm `dispatch-api` readiness via `curl -fsS http://localhost:8088/api/workers` and inspect Nginx logs (`docker logs postyard-frontend`) for `corr="..."` correlation IDs.
- **Nginx returns `502 Bad Gateway` when running container standalone without Compose:**
  - `nginx/default.conf` resolves `dispatch-api` via Docker's embedded DNS (`127.0.0.11`, `resolver_timeout 2s`), which exists on user-defined Docker bridge networks (`postyard_edge_net` or `--network <bridge>`). Run via `docker compose up` or attach the container to a user-defined bridge.
- **HTTP `429 Rate Limit Exceeded` during load testing:**
  - Edge `limit_req_zone` allows `20 req/s` with `burst=40 nodelay` per client IP on `/api/`. Use the batch endpoint (`POST /api/messages/batch`, `1..100` emails in one request) rather than firing rapid single requests.
- **Messages accumulate in `DEAD_LETTER`:**
  - Filter the `DEAD LETTER` tab, click **Audit Log** to inspect per-attempt SMTP errors and `X-Correlation-ID`, verify Mailpit health (`http://localhost:8025/readyz`), and click **Replay DLQ** to re-enqueue via the backend's Transactional Outbox.

---

<a id="en-20-appendix-a"></a>
## 20. Technical Appendix A: Complete 14-Suite Vitest Catalog & 3 Playwright Specs

### 20.1 Complete 14-Suite Vitest Catalog (`67 / 67` Passing)

| # | Spec File (`src/...`) | Category | Tests | Verified Invariants |
|---:|---|---|---:|---|
| 1 | `src/app/app.spec.ts` | Shell & Theme | 3 | Root shell mount, header copy, Light/Dark toggle, `data-theme`, `aria-pressed`, `localStorage` restore |
| 2 | `src/app/domain/models/message.model.spec.ts` | Domain White-Box | 5 | Terminal `SENT` immutability, forward transitions, `DEAD_LETTER -> QUEUED` replay, out-of-order rejection |
| 3 | `src/app/domain/utils/time-format.spec.ts` | Domain Util | 1 | Cached `Intl.DateTimeFormat` 24-hour clock output and `--:--:--` invalid date fallback |
| 4 | `src/app/application/store/dispatch.store.spec.ts` | Store Concurrency | 11 | Initial hydration, `switchMap` load cancellation, detail switching, monotonic SSE updates, filtered replenishment, `150 ms` debounce coalescing, idempotency totals, `409` replay errors, degraded poll isolation, tab visibility pause/restore, post-disconnect pipeline liveness |
| 5 | `src/app/infrastructure/http/dispatch-http.adapter.spec.ts` | HTTP Contract | 7 | `Idempotency-Key` header + `X-Idempotency-Replayed` detection, status/page/size query params, URL-encoded IDs, `404`/`400`/`429` ProblemDetail mapping, batch & cluster endpoints |
| 6 | `src/app/infrastructure/http/problem-detail.mapper.spec.ts` | Mapper White-Box | 6 | Non-HTTP errors, offline `status: 0`, RFC 9457 `errors` filtering, `currentStatus` (`409`), `idempotencyKey` (`422`), Nginx `429`/`502`/`503`/`504` titles & fallbacks |
| 7 | `src/app/infrastructure/sse/dispatch-sse.adapter.spec.ts` | SSE Resilience | 4 | Equal-jitter `[ceiling/2, ceiling]` bounds, `CONNECTED` + `HEARTBEAT` + all 6 named dispatch events, malformed JSON resilience, backoff reset & unsubscribe teardown |
| 8 | `src/app/presentation/console/console-page.spec.ts` | Page Integration | 4 | KPI/worker/SSE hydration & disconnect on destroy, RFC 9457 `role="alert"` banner + dismiss, `role="status"` polite confirmation, degraded telemetry badge |
| 9 | `src/app/presentation/console/components/compose-form.spec.ts` | Form Black-Box | 8 | Trimmed single payload + `Idempotency-Key`, blank key normalization, email & boundary validation (`180`/`128`), UUID generate/clear, `aria-invalid`/`aria-describedby`, configurable `1..100` batch dispatch & single-dispatch isolation, `isSubmitting` disabled states |
| 10 | `src/app/presentation/console/components/queue-metrics.spec.ts` | Widget Unit | 2 | Computed pending count (`queued + processing`), DLQ alert class toggle, dynamic hostname Mailpit URL derivation |
| 11 | `src/app/presentation/console/components/worker-strip.spec.ts` | Widget Zoneless | 4 | Worker replica hostnames & counts, `12 s` boundary `HEALTHY -> STALE` transition, invalid timestamp safety, empty scale guidance |
| 12 | `src/app/presentation/console/components/status-filter-tabs.spec.ts` | A11y Widget | 1 | WAI-ARIA `aria-selected`, roving `tabindex`, click selection, ignoring non-navigation keys (`Tab`, `Enter`) |
| 13 | `src/app/presentation/console/components/message-table.spec.ts` | Ledger Black-Box | 8 | `scope="col"` headers, `SIM FAIL` & DLQ-only replay button, Arrow/Home/End roving tabs, clipboard Trace ID copy + `Copied!` timer, audit toggle, `Replaying...` disable, pagination bounds, loading/empty states, audit drawer integration |
| 14 | `src/app/presentation/console/components/attempt-audit-drawer.spec.ts` | Drawer Unit | 3 | Message metadata (`id`, `correlationId`, `idempotencyKey`), `lastError`, multi-attempt outcomes/durations, loading & empty waiting states |

### 20.2 Playwright Chromium E2E & NFR Suite (`e2e/`)

| Spec File | Tests | Scope |
|---|---:|---|
| [`e2e/acceptance.spec.ts`](e2e/acceptance.spec.ts) | 6 | Stateful mocked UAT: live SSE + 3 workers + Mailpit link, `Idempotency-Key` deduplication, 30-email batch dispatch, `DEAD LETTER` filter + audit + replay, client validation + RFC 9457 `400` alert, live SSE transition without reload |
| [`e2e/accessibility-security.spec.ts`](e2e/accessibility-security.spec.ts) | 4 | Zero WCAG 2.1 AA violations on default console, zero WCAG 2.1 AA violations with audit drawer + RFC 9457 alert in **both Light Mode and Night Mode**, keyboard-only `Tab` traversal, containerized Nginx security/CSP/correlation/cache headers |
| [`e2e/live-stack.spec.ts`](e2e/live-stack.spec.ts) | 1 | Live end-to-end verification against running `postyard-backend` (`--scale delivery-worker=3`) + `postyard-frontend` (`:8088`) + Mailpit (`:8025`) |

---

<a id="en-21-appendix-b"></a>
## 21. Technical Appendix B: Design System Tokens, WAI-ARIA Matrix & Bundle Budgets

### 21.1 Monochrome Token System (`src/app/app.ts`)

| Token | Light Mode (`:root`) | Night Mode (`[data-theme="dark"]`) | Usage |
|---|---|---|---|
| `--py-bg-canvas` | `#fafafa` | `#0a0a0a` | Page background & table header/row inset |
| `--py-bg-surface` | `#ffffff` | `#121212` | Primary cards, topbar, inputs, buttons |
| `--py-bg-subtle` | `#f5f5f5` | `#1a1a1a` | Segmented tab rail, badges, code chips |
| `--py-border-subtle` | `#e5e5e5` | `#242424` | Card borders & table row hairlines |
| `--py-border-strong` | `#d4d4d4` | `#383838` | Interactive control borders |
| `--py-text-primary` | `#0a0a0a` | `#f5f5f5` | Headings, values, primary copy |
| `--py-text-secondary` | `#525252` | `#b8b8b8` | Subtitles, metadata, inactive tabs |
| `--py-text-muted` | `#666666` | `#9e9e9e` | Table headers, secondary captions |
| `--py-ink-solid` / `--py-ink-fg` | `#0a0a0a` / `#ffffff` | `#f5f5f5` / `#0a0a0a` | High-contrast primary CTA & brand mark |
| `--py-signal-ok` | `#15803d` | `#4ade80` | `6 px` active/sent dot & `SENT` attempt |
| `--py-signal-warn` | `#a16207` | `#fbbf24` | `6 px` retrying/stale/reconnecting signal |
| `--py-signal-err` | `#b91c1c` | `#f87171` | `DEAD_LETTER`, failed attempts, `Replay DLQ` |

### 21.2 WAI-ARIA Keyboard & Landmark Matrix

| Surface | ARIA Role / Attributes | Keyboard Behavior |
|---|---|---|
| **Theme Switcher** | `aria-pressed`, dynamic `aria-label` | `Enter` / `Space` toggles Light & Night Mode immediately |
| **Feedback Banner** | `role="alert"` + `aria-live="assertive"` (error) or `role="status"` + `aria-live="polite"` | Announced automatically; dismissible via keyboard-focused button |
| **Status Filter Tabs** | `role="tablist"`, `role="tab"`, `aria-selected`, roving `tabindex`, `aria-controls` | `ArrowRight` / `ArrowLeft` wrap cyclically; `Home` / `End` jump to first/last tab |
| **Delivery Ledger** | `role="tabpanel"`, `aria-labelledby`, `<caption class="sr-only">`, `<th scope="col">` | `Audit Log` exposes `aria-expanded`; Trace ID button exposes full ID + `sr-only` action hint |
| **Composer Inputs** | Explicit `<label for>`, `aria-invalid`, `aria-describedby` | Validation errors bound programmatically to every input |

### 21.3 Production Bundle & Coverage Budgets (`angular.json`)

| Gate | Configured Limit | Observed Value | Status |
|---|---|---|:---:|
| **Initial Bundle Warning / Error** | `380 kB` / `450 kB` raw | `368.27 kB` raw (`92.68 kB` transfer) | PASS |
| **Component Style Budget** | `16 kB` warning / `24 kB` error | `0` warnings | PASS |
| **Vitest Coverage Thresholds** | `90%` stmts · `85%` branches · `80%` funcs · `90%` lines | `96.74%` · `92.28%` · `86.20%` · `97.05%` | PASS |

---

<a id="en-22-appendix-c"></a>
## 22. Technical Appendix C: Hardened Edge Blueprint (`Dockerfile`, Nginx & Compose)

### 22.1 Multi-Stage [`Dockerfile`](Dockerfile)

```dockerfile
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
```

### 22.2 Canonical Security Headers ([`nginx/security-headers.conf`](nginx/security-headers.conf))

```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'self'; base-uri 'self'; object-src 'none'" always;
add_header X-Correlation-ID $correlation_id always;
```

### 22.3 Dynamic DNS, Rate Limiting & Zero-Buffer SSE ([`nginx/default.conf`](nginx/default.conf))

```nginx
limit_req_zone $binary_remote_addr zone=postyard_api:10m rate=20r/s;

server {
    listen 8080;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    resolver 127.0.0.11 valid=10s ipv6=off;
    resolver_timeout 2s;
    include /etc/nginx/security-headers.conf;

    location = /api/events {
        set $dispatch_upstream http://dispatch-api:8080;
        proxy_pass $dispatch_upstream;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_set_header X-Correlation-ID $correlation_id;
        proxy_hide_header X-Correlation-ID;
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;
        proxy_read_timeout 3600s;
    }

    location /api/ {
        limit_req zone=postyard_api burst=40 nodelay;
        client_max_body_size 128k;
        set $dispatch_upstream http://dispatch-api:8080;
        proxy_pass $dispatch_upstream;
        proxy_http_version 1.1;
        proxy_set_header X-Correlation-ID $correlation_id;
        proxy_hide_header X-Correlation-ID;
    }
}
```

---

<a id="en-23-appendix-d"></a>
## 23. Technical Appendix D: Hygiene Gate (`check-hygiene.sh`) & Live E2E (`verify-e2e.sh`)

- **[`scripts/check-hygiene.sh`](scripts/check-hygiene.sh):** Walks all tracked source, E2E, Nginx, script, workflow, and root container files enforcing `wc -l <= 500`, rejects any split `.html`/`.css`/`.scss`/`.js`/`.mjs`/`.cjs` file outside `src/index.html`, and greps non-spec TypeScript files across `src/app/domain`, `src/app/application`, and `src/app/presentation/console/components` to block upward or cross-layer imports.
- **[`scripts/verify-e2e.sh`](scripts/verify-e2e.sh):** Runs 6 live black-box assertions against the containerized edge proxy (`http://127.0.0.1:8088`) and Mailpit (`http://127.0.0.1:8025`):
  1. Verifies all 7 SPA security, CSP, cache, and `X-Correlation-ID` response headers.
  2. Waits for `>= 3` live scaled `delivery-worker` replicas through `/api/workers` and asserts exactly `1` canonical `X-Correlation-ID` header.
  3. Verifies zero-buffered `event:CONNECTED` SSE handshake at `/api/events`.
  4. Sends an invalid email payload with custom `X-Correlation-ID` and asserts HTTP `400` RFC 9457 `urn:postyard:error:validation-failed`, `errors`, and preserved `correlationId`.
  5. Verifies `Idempotency-Key` deduplication (`202 Accepted` on first call -> `200 OK` + `X-Idempotency-Replayed: true` on replay).
  6. Confirms real SMTP email arrival in Mailpit (`/api/v1/messages`).

---

<a id="en-24-appendix-e"></a>
## 24. Technical Appendix E: Quality Gate Summary, Documentation, Roadmap & Author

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

### Roadmap
- [x] Angular 22 Zoneless 100% TypeScript SFC console with Clean Architecture CI enforcement
- [x] Hardened Alpine 3.24 + Nginx 1.30 non-root edge (`UID 1001`, `0` Trivy CVEs, dynamic Docker DNS)
- [x] 67 Vitest specs (`>= 90%` CI gate) + 11 Playwright Chromium specs (UAT, WCAG 2.1 AA Light & Dark, Live E2E)
- [x] Monochrome Light & Night Mode with `localStorage` persistence and configurable `1..100` batch controls
- [ ] Optional CSV/JSON ledger snapshot export directly from the filtered delivery table

### Author
**Author:** Yuri Vieira<br>
**GitHub:** [https://github.com/DevYuriVieira](https://github.com/DevYuriVieira)

---

<a id="en-25-appendix-f"></a>
## 25. Technical Appendix F: Store, SSE Adapter & Error Mapper Source Excerpts

### 25.1 Persistent `switchMap` Query Pipelines ([`dispatch.store.ts`](src/app/application/store/dispatch.store.ts))

Query pipelines live in `pipelineSubscriptions` and survive `disconnect()`, so filter and page changes keep cancelling superseded HTTP calls:

```ts
this.pipelineSubscriptions.add(
  this.messageLoad$
    .pipe(
      switchMap(({ page, showLoading }) => {
        if (showLoading) {
          this.isLoadingState.set(true);
        }
        return this.gateway
          .listMessages({ status: this.statusFilterState(), page, size: this.pageSizeState() })
          .pipe(
            finalize(() => {
              if (showLoading) {
                this.isLoadingState.set(false);
              }
            }),
            catchError((error: unknown) => {
              this.recordError(error, 'Failed to load messages.');
              return EMPTY;
            }),
          );
      }),
    )
    .subscribe((response) => {
      this.messagesState.set(response.items);
      this.pageState.set(response.page);
      this.totalElementsState.set(response.totalElements);
      this.totalPagesState.set(response.totalPages);
    }),
);
```

### 25.2 Monotonic Merge of SSE Events

Events that would regress a delivered message are ignored before any signal is written:

```ts
private mergeEventIntoMessage(current: Message, event: DispatchEvent): Message {
  if (!canTransitionMonotonically(current.status, event.status, current.attemptCount, event.attemptCount)) {
    return current;
  }
  return {
    ...current,
    status: event.status,
    workerId: event.workerId ?? current.workerId,
    attemptCount: event.attemptCount,
    lastError: event.lastError,
    updatedAt: event.timestamp,
    sentAt: event.status === 'SENT' ? event.timestamp : current.sentAt,
  };
}
```

### 25.3 Named-Event SSE Subscription with Equal-Jitter Reconnect ([`dispatch-sse.adapter.ts`](src/app/infrastructure/sse/dispatch-sse.adapter.ts))

```ts
export function computeJitteredBackoffMs(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  randomFn: () => number = Math.random,
): number {
  const ceiling = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
  const half = ceiling / 2;
  const clampedRandom = Math.min(1, Math.max(0, randomFn()));
  return Math.round(half + clampedRandom * half);
}

// dispatch-api emits named SSE events, which do not trigger default onmessage.
for (const eventType of DISPATCH_EVENT_TYPES) {
  current.addEventListener(eventType, (event) => {
    const parsed = parseDispatchEvent(event.data);
    if (parsed) {
      subscriber.next({ kind: 'DISPATCH_EVENT', event: parsed });
    }
  });
}
```

### 25.4 RFC 9457 Normalization ([`problem-detail.mapper.ts`](src/app/infrastructure/http/problem-detail.mapper.ts))

```ts
return {
  type: readString(payload?.type) ?? 'about:blank',
  title: readString(payload?.title) ?? defaultTitleForStatus(error.status),
  status: typeof payload?.status === 'number' ? payload.status : error.status,
  detail: readString(payload?.detail) ?? defaultDetailForStatus(error.status, error.statusText),
  correlationId: readString(payload?.correlationId) ?? headerCorrelationId,
  currentStatus: readMessageStatus(payload?.currentStatus),
  idempotencyKey: readString(payload?.idempotencyKey),
  errors: readFieldErrors(payload?.errors),
  // type, instance and timestamp omitted for brevity
};
```

| Failure Class | Mapped Title | Notes |
|---|---|---|
| `error.status === 0` | `Service Unavailable` | Network or CORS failure, `X-Correlation-ID` header used as trace fallback |
| `429` | `Rate Limit Exceeded` | Nginx `limit_req_zone`, no JSON body expected |
| `502`, `503`, `504` | `Gateway Unavailable` | Upstream failure, raw HTML error page never shown |
| Any other status | `HTTP <status>` | Used only when the body carries no RFC 9457 `title` |

---

<a id="en-26-appendix-g"></a>
## 26. Technical Appendix G: CI Workflow, Coverage Gate & Playwright Runner Blueprint

### 26.1 Enforced Coverage Thresholds ([`angular.json`](angular.json))

```json
"test": {
  "builder": "@angular/build:unit-test",
  "options": {
    "coverageThresholds": {
      "statements": 90,
      "branches": 85,
      "functions": 80,
      "lines": 90
    }
  }
}
```

### 26.2 Hardened Container Verification Job ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))

The `container-security` job runs the real image on a user-defined bridge, read-only, with every capability dropped, and points Playwright at it:

```yaml
- name: Build hardened non-root Alpine 3.24 Nginx image
  run: docker build -t postyard-frontend:ci .
- name: Run hardened container on user bridge and execute Playwright
  run: |
    docker network create postyard_ci_net
    docker run -d --name postyard-frontend-ci \
      --network postyard_ci_net \
      --add-host=dispatch-api:127.0.0.1 \
      --read-only \
      --tmpfs /tmp:mode=1777 \
      --tmpfs /var/cache/nginx:uid=1001,gid=1001,mode=0755 \
      --cap-drop=ALL \
      --security-opt=no-new-privileges:true \
      -p 18088:8080 \
      postyard-frontend:ci
    PLAYWRIGHT_BASE_URL=http://127.0.0.1:18088 \
    PLAYWRIGHT_CHECK_EDGE_HEADERS=true \
    npx playwright test e2e/acceptance.spec.ts e2e/accessibility-security.spec.ts
- name: Scan OCI image with Trivy
  uses: aquasecurity/trivy-action@<pinned-sha>
  with:
    image-ref: postyard-frontend:ci
    exit-code: 1
    ignore-unfixed: true
    severity: CRITICAL,HIGH
```

### 26.3 Playwright Runner ([`playwright.config.ts`](playwright.config.ts))

```ts
const externalBaseUrl = process.env['PLAYWRIGHT_BASE_URL'];
const baseURL = externalBaseUrl || 'http://127.0.0.1:4200';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  use: { baseURL, trace: 'on-first-retry', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: externalBaseUrl
    ? undefined
    : { command: 'npm run start -- --host 127.0.0.1 --port 4200', url: 'http://127.0.0.1:4200', reuseExistingServer: !process.env['CI'] },
});
```

---

<a id="en-27-appendix-h"></a>
## 27. Technical Appendix H: Production Checklist & Responsive Verification Matrix

| Verification Item | Command / Artifact | Verified Status |
|---|---|---|
| **Hygiene & Architecture Gate** | `bash scripts/check-hygiene.sh` | **PASS** (`<= 500` LOC, `0` split files, layer boundaries) |
| **TypeScript Strict Compilation** | `npm run typecheck` | **PASS** (`0` errors) |
| **Unit & Component Suite** | `npm run test:coverage` | **PASS** (`14/14` suites, `67/67` tests, `96.74%` statements) |
| **Production Bundle** | `npm run build` | **PASS** (`368.33 kB` raw, `92.66 kB` transfer, `0` warnings) |
| **Hardened Container UAT & WCAG** | Playwright against the read-only Alpine image | **PASS** (`10/10`, `0` WCAG 2.1 AA violations in Light and Dark) |
| **Live Stack Integration** | `scripts/verify-e2e.sh` + `e2e/live-stack.spec.ts` | Run against `postyard-backend --scale delivery-worker=3` + Mailpit before PR #4 |
| **Image Vulnerability Scan** | Trivy `CRITICAL,HIGH` | **PASS** (`0` findings on the Alpine 3.24 image) |

### Horizontal Overflow Verification (Chromium, Night Mode, populated ledger)

| Viewport | Horizontal Overflow | Notes |
|---|:---:|---|
| `1440 x 900` Desktop | **0 px** | Composer and workers share one row |
| `768 x 1024` Tablet | **0 px** | Single-column workspace grid |
| `390 x 844` Mobile | **0 px** | Ledger scrolls inside `.table-scroll`, page does not |

> The ledger table keeps its natural width and scrolls horizontally inside its own container on narrow screens, so the page itself never overflows.

---
---

<a name="-português"></a>
# 🇧🇷 Português

## Resumo Executivo de Engenharia

| Área de Engenharia | Implementação no Postyard Frontend |
|---|---|
| **Framework & Reatividade** | **Angular 22.1** (`provideZonelessChangeDetection`, componentes standalone, Signals nativos + `computed()`, `ChangeDetectionStrategy.OnPush`, Typed Reactive Forms, `HttpClient(withFetch())`) |
| **Disciplina 100% TypeScript SFC** | Todos os componentes declaram `template` e `styles` inline dentro de arquivos `.ts`, entregando **zero** arquivos separados `.html`, `.css`, `.scss`, `.sass`, `.less` ou `.js`/`.mjs`/`.cjs` (apenas o `src/index.html` exigido pelo bundler) |
| **Clean Architecture & Limite de LOC** | Camadas estritas voltadas para o centro (`domain` <- `application` <- `infrastructure` / `presentation`) e teto de `<= 500` linhas por arquivo verificados automaticamente no CI por [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh) |
| **Telemetria em Tempo Real (SSE)** | Stream `EventSource` nomeado (`/api/events`) tratando `CONNECTED`, `HEARTBEAT` e todos os 6 eventos do ciclo de vida com **backoff exponencial Equal-Jitter**, coalescência debounced (`150 ms`) e transições monotônicas espelhando a `dispatch-api` |
| **Concorrência & Economia de Aba** | Pipelines de leitura com cancelamento `switchMap` (`messageLoad$`, `detailLoad$`, `clusterLoad$`), badge isolado de telemetria degradada e pausa/retomada de polling via Page Visibility API (`visibilitychange`) |
| **UX de Despacho, Idempotência & Replay** | Envio individual com gerador UUID de `Idempotency-Key` e banner de deduplicação (`200 X-Idempotency-Replayed`), seletor configurável de lote **`1..100`** (padrão `30`), toggle `simulateFailure`, gaveta expansível de auditoria SMTP por tentativa, cópia rápida de Trace ID e **Replay DLQ** |
| **Normalização RFC 9457** | [`problem-detail.mapper.ts`](src/app/infrastructure/http/problem-detail.mapper.ts) normaliza respostas `ProblemDetail` do Spring Boot (`400` com mapa de campos, `404`, `409 currentStatus`, `422 idempotencyKey`), `429` do Nginx, `502/503/504` e falhas de rede offline |
| **Design System Monocromático & Night Mode** | Estética de console operacional **monocromática em Light Mode & Night Mode** (`data-theme` persistido em `localStorage` com fallback `prefers-color-scheme`), contadores em `tabular-nums` e **0 violações WCAG 2.1 AA** validadas pelo `@axe-core/playwright` em ambos os temas |
| **Acessibilidade (WCAG 2.1 AA)** | Filtro de status WAI-ARIA 1.2 com roving tabindex (`ArrowRight`, `ArrowLeft`, `Home`, `End`), `role="tabpanel"` + `aria-labelledby`, regiões `role="alert"` / `role="status"`, validação `aria-invalid` + `aria-describedby` e tabela com `scope="col"` |
| **Container de Borda Hardened** | Multi-stage `node:22-alpine` -> **`alpine:3.24` + `nginx 1.30.9-r0` atualizado** (`27.4 MB`, usuário dedicado `UID/GID 1001:1001` `postyard`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, **0 CVEs CRITICAL/HIGH no Trivy**) |
| **Proxy Reverso Nginx & Segurança** | DNS dinâmico do Docker (`resolver 127.0.0.11 valid=10s`, `resolver_timeout 2s`), `limit_req_zone` (`20r/s`, burst `40`), `client_max_body_size 128k`, SSE sem buffering (`/api/events`), propagação canônica de `X-Correlation-ID` sem duplicidade, `CSP` estrito, `Permissions-Policy` e cache `no-cache` vs `immutable` |
| **Pirâmide de Testes Automatizados** | **14 suítes Vitest / 67 testes aprovados** (`96.74%` statements, `92.28%` branches, `86.20%` functions, `97.05%` lines com thresholds travados em `angular.json`) + **11 specs Playwright Chromium** (UAT, WCAG 2.1 AA Light & Dark, Edge Headers e E2E ao vivo com backend + Mailpit) |
| **CI/CD & Supply-Chain** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) com todas as GitHub Actions pinadas por SHA completo de commit, `hygiene-gate`, `verify-app`, Playwright em container read-only e scan Trivy |

---

## Sumário

<details open>
<summary><b>Clique para expandir / recolher o sumário completo (25 seções)</b></summary>

1. [Visão Geral e Padrões de Engenharia](#pt-1-visao-geral)
2. [Origem e Referência de Modernização (Cod3r 2017 -> Postyard 2026)](#pt-2-modernizacao)
3. [Funcionalidades Principais e Fluxos do Operador](#pt-3-funcionalidades)
4. [Arquitetura de Sistema, Borda Nginx e Tempo Real](#pt-4-arquitetura)
5. [Clean Architecture e Gate de Higiene no CI](#pt-5-clean-architecture)
6. [Modelo de Domínio e Máquina de Estados Monotônica](#pt-6-modelo-dominio)
7. [Concorrência na Store, switchMap e Page Visibility](#pt-7-concorrencia)
8. [Ciclo de Vida SSE e Reconexão com Backoff Equal-Jitter](#pt-8-sse)
9. [Contrato REST, Idempotency-Key e Erros RFC 9457](#pt-9-contrato-rest)
10. [Design System Monocromático, Night Mode e WCAG 2.1 AA](#pt-10-design-a11y)
11. [Matriz de Cenários de Falha e Resiliência no Cliente](#pt-11-falhas)
12. [Pirâmide de Testes Automatizados (Vitest e Playwright)](#pt-12-testes)
13. [Containerização de Borda e Hardening Nginx](#pt-13-docker-nginx)
14. [Pipeline CI/CD e Governança de Supply-Chain](#pt-14-cicd)
15. [Estrutura do Repositório e Stack Tecnológica](#pt-15-estrutura-stack)
16. [Como Executar, Scripts, E2E Ao Vivo e Variáveis de Ambiente](#pt-16-como-executar)
17. [Decisões Arquiteturais e Escopo Deliberado](#pt-17-decisoes)
18. [Runbooks Operacionais de SRE e Troubleshooting](#pt-18-runbooks)
19. [Resumo do Quality Gate, Roadmap e Autor](#pt-19-resumo-autor)
20. [Apêndice Técnico A: Catálogo Completo das 14 Suítes Vitest e 3 Specs Playwright](#pt-20-apendice-a)
21. [Apêndice Técnico B: Tokens do Design System, Matriz WAI-ARIA e Orçamentos](#pt-21-apendice-b)
22. [Apêndice Técnico C: Blueprint da Borda Hardened (Dockerfile, Nginx e Compose)](#pt-22-apendice-c)
23. [Apêndice Técnico D: Trechos do Código da Store, SSE e Mapper de Erros](#pt-23-apendice-d)
24. [Apêndice Técnico E: Workflow de CI, Gate de Cobertura e Runner Playwright](#pt-24-apendice-e)
25. [Apêndice Técnico F: Checklist de Produção e Matriz de Verificação Responsiva](#pt-25-apendice-f)

</details>

---

<a id="pt-1-visao-geral"></a>
## 1. Visão Geral e Padrões de Engenharia

O **Postyard Frontend** é o console em tempo real de despacho assíncrono de e-mails e observabilidade de workers da plataforma **Postyard**. Ele permite enviar e-mails individuais ou em lote configurável (`1..100` mensagens), garantir entrega sem duplicação via `Idempotency-Key`, simular falhas SMTP determinísticas para observar retries com backoff exponencial Full-Jitter, auditar cada tentativa por container `delivery-worker` escalado, reprocessar itens em `DEAD_LETTER` com um clique e conferir os e-mails reais entregues no **Mailpit** (`:8025`).

Cinco regras rígidas de engenharia governam cada arquivo do repositório:
1. **Código e Operação 100% em Inglês:** tipos, rotas, interface, testes, commits, PRs e documentos arquiteturais seguem inglês técnico limpo.
2. **100% TypeScript Single-File Components (SFCs):** cada componente Angular 22 declara `template` e `styles` inline no próprio `.ts`, com **zero** arquivos separados `.html` (exceto `src/index.html`), `.css`, `.scss` ou `.js`/`.mjs`.
3. **Clean Architecture Verificada em CI:** direção de dependências (`domain` <- `application` <- `infrastructure` / `presentation`) validada automaticamente por [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh).
4. **Limite Máximo de 500 Linhas por Arquivo:** todos os arquivos de código, teste, Nginx, Docker, script e workflow ficam abaixo de `500` linhas (`wc -l`).
5. **Comentários Mínimos:** código autoexplicativo; comentários permitidos apenas em invariantes críticas não óbvias.

---

<a id="pt-2-modernizacao"></a>
## 2. Origem e Referência de Modernização (Cod3r 2017 -> Postyard 2026)

Inspirado no **Capítulo 6 (Envio Assíncrono de E-mails Multi-Container com Nginx Proxy Reverso e Workers)** do clássico **Curso de Docker** da **Cod3r** (*Juracy Filho & Leonardo Leitão*, v1.0, 2017). Em vez de reproduzir um `<form>` estático de 2017 servido por `nginx:1.13` como `root`, o Postyard reengenha a camada de borda e o console operacional para o padrão de produção de 2026 sem overengineering:

| Dimensão | Curso Cod3r Original (2017) | Modernização Postyard Frontend (2026) |
|---|---|---|
| **UI e Estado** | Formulário HTML estático | **Angular 22** (Zoneless Signals, `OnPush`, Reactive Forms tipados, **100% TS SFCs**) |
| **Arquitetura** | Arquivo único sem camadas | **Clean Architecture** (`domain`, `application`, `infrastructure`, `presentation`) verificada em CI |
| **Fluxos de Despacho** | Envio unitário simples | Envio com `Idempotency-Key` + lote **`1..100`** + toggle `simulateFailure` + **Replay DLQ** em 1 clique |
| **Observabilidade** | `docker logs` manual no terminal | **SSE sem buffering (`/api/events`)**, cards de workers escalados com detecção `STALE`, strip de KPIs e drawer SMTP |
| **Erros & Rastreamento** | Status HTTP genérico | Alertas **RFC 9457 `ProblemDetail`** (`400`/`404`/`409`/`422`), mapeamento `429` do Nginx e `X-Correlation-ID` copiável |
| **Proxy e Container** | `nginx:1.13` rodando como `root` | **`alpine:3.24` + `nginx 1.30.9-r0`** (`27.4 MB`, `UID 1001`, `read_only`, `cap_drop: [ALL]`, DNS dinâmico, CSP, **0 CVEs Trivy**) |
| **Design e Acessibilidade** | Inexistente | Sistema **monocromático Light & Night Mode**, abas WAI-ARIA 1.2 e **0 violações WCAG 2.1 AA** em ambos os temas |
| **Qualidade** | Teste manual no navegador | **67 specs Vitest** (`96.74%` stmts) + **11 specs Playwright** + `scripts/verify-e2e.sh` + CI pinado por SHA |

---

<a id="pt-3-funcionalidades"></a>
## 3. Funcionalidades Principais e Fluxos do Operador

1. **Strip Unificado de Métricas (`QueueMetricsComponent`):** Exibe contadores em `tabular-nums` para Pending (`queued + active + jobsStreamLength`), Retrying (`retryScheduledCount` + profundidade ZSET), Sent (`SMTP 250 OK`), Dead-Letter (`deadLetterCount` + DLQ stream) e link dinâmico para o **Mailpit Inbox** (`:8025`).
2. **Compositor de Despacho com Seletor de Lote `1..100` (`ComposeFormComponent`):** Formulário reativo tipado alinhado aos limites da `dispatch-api` (`recipient <= 245`, `subject <= 180`, `body <= 10.000`, `idempotencyKey <= 128`, `batchCount 1..100`), gerador/limpeza UUID de `Idempotency-Key`, toggle `Simulate SMTP failure` e controle segmentado `[ 30 | Dispatch 30-Email Batch ]` desacoplado da validação do envio individual.
3. **Rack de Workers Escalados (`WorkerStripComponent`):** Lista cada container `delivery-worker` ativo (`--scale delivery-worker=3`) com hostname, total processado, horário de início, último heartbeat e relógio zoneless (`3 s`) sensível à visibilidade da aba que marca `STALE` acima de `12 s` sem batimento.
4. **Delivery Ledger e Auditoria SMTP (`MessageTableComponent`, `StatusFilterTabsComponent`, `AttemptAuditDrawerComponent`):** Abas de filtro acessíveis por teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`), botão de cópia de `X-Correlation-ID` com feedback `Copied!`, paginação server-side, drawer expansível por tentativa (`#attemptNumber`, `outcome`, `workerId`, `durationMs`, `errorMessage`) e botão **Replay DLQ**.
5. **Monochrome Light & Night Mode (`App`):** Botão discreto no topo alternando `data-theme="light" | "dark"` com persistência segura em `localStorage` (`postyard:theme`) e respeito automático a `prefers-color-scheme: dark`.

---

<a id="pt-4-arquitetura"></a>
## 4. Arquitetura de Sistema, Borda Nginx e Tempo Real

O navegador consome a SPA Angular 22 e todas as rotas `/api/*` e `/api/events` através de um único entrypoint no proxy reverso Nginx (`:8088 -> :8080`), eliminando CORS em ambiente containerizado e isolando a `dispatch-api` dentro da rede `postyard_edge_net`.

```mermaid
flowchart LR
  subgraph Client ["Navegador (SPA Angular 22 Zoneless)"]
    Shell["App Shell\n(Tokens Light/Dark + RouterOutlet)"]
    Page["ConsolePage\n(Strip de Telemetria + Alertas + Workspace)"]
    Widgets["SFCs Apresentacionais\n(QueueMetrics, ComposeForm, WorkerStrip, Ledger)"]
    Store["DispatchStore\n(Signals + switchMap + Debounce SSE 150ms)"]
    Http["DispatchHttpAdapter\n(HttpClient fetch + Mapper RFC 9457)"]
    Sse["DispatchSseAdapter\n(EventSource nomeado + Backoff Equal-Jitter)"]
    Shell --> Page --> Widgets
    Page --> Store
    Store --> Http
    Store --> Sse
  end

  subgraph Edge ["Proxy Nginx Hardened (:8088 -> :8080, UID 1001)"]
    Static["Assets Estaticos\n(CSP + Permissions-Policy + immutable / no-cache)"]
    ApiProxy["/api/*\n(20r/s burst 40, limite 128k, DNS 127.0.0.11)"]
    SseProxy["/api/events\n(proxy_buffering off, HTTP/1.1, 3600s)"]
  end

  subgraph Backend ["postyard-backend (postyard_edge_net)"]
    API["dispatch-api:8080\n(Java 21, Spring Boot 4.2.1, Outbox)"]
    Workers["delivery-worker (x3)\n(Redis 7 Streams + SMTP Mailpit)"]
    Mailpit["Mailpit Inbox UI (:8025)"]
  end

  Shell -->|"GET / e JS com hash"| Static
  Http -->|"/api/messages, /batch, /replay, /workers"| ApiProxy --> API
  Sse -->|"GET /api/events"| SseProxy --> API
  API <--> Workers --> Mailpit
```

---

<a id="pt-5-clean-architecture"></a>
## 5. Clean Architecture e Gate de Higiene no CI

- **`src/app/domain`:** tipos puros (`Message`, `DeliveryAttempt`, `ActiveWorker`, `QueueMetrics`, `ProblemDetailError`), guarda monotônica (`canTransitionMonotonically`) e formatador de hora UTC (`formatClockTime`). Zero imports de Angular ou RxJS.
- **`src/app/application`:** portas abstratas (`DispatchGatewayPort`, `DispatchStreamPort`) e store reativa (`DispatchStore`). Zero imports de `HttpClient`, `infrastructure/` ou `presentation/`.
- **`src/app/infrastructure`:** adaptador HTTP (`DispatchHttpAdapter`), tradutor RFC 9457 (`toProblemDetailError`) e cliente SSE resiliente (`DispatchSseAdapter`).
- **`src/app/presentation/console`:** `ConsolePage` (orquestrador conectado à store) e 6 widgets apresentacionais desacoplados (`QueueMetricsComponent`, `WorkerStripComponent`, `ComposeFormComponent`, `StatusFilterTabsComponent`, `MessageTableComponent`, `AttemptAuditDrawerComponent`).

Todas essas fronteiras, o limite `<= 500 LOC/arquivo` e a regra de zero arquivos `.html`/`.css`/`.scss`/`.js` separados são verificados em CI por [`scripts/check-hygiene.sh`](scripts/check-hygiene.sh).

---

<a id="pt-6-modelo-dominio"></a>
## 6. Modelo de Domínio e Máquina de Estados Monotônica

Como os workers entregam em semântica *at-least-once* com `XAUTOCLAIM` no Redis 7 Streams, eventos SSE podem chegar fora de ordem. A função pura `canTransitionMonotonically` em [`message.model.ts`](src/app/domain/models/message.model.ts) espelha a regra da `dispatch-api`:
- O estado terminal **`SENT`** nunca regride para estados anteriores;
- **`DEAD_LETTER -> QUEUED`** é permitido exclusivamente no fluxo explícito de replay;
- Eventos atrasados com `attemptCount` menor que o estado atual são descartados.

```mermaid
stateDiagram-v2
    [*] --> QUEUED : POST /api/messages ou /batch
    QUEUED --> PROCESSING : Worker consome o job do stream
    PROCESSING --> SENT : SMTP 250 OK (Terminal, sem regressao)
    PROCESSING --> RETRY_SCHEDULED : Falha transitoria (tentativa < maxAttempts)
    RETRY_SCHEDULED --> QUEUED : Promotor move job vencido do ZSET
    PROCESSING --> DEAD_LETTER : Retries esgotados (tentativa >= maxAttempts)
    DEAD_LETTER --> QUEUED : Operador aciona Replay DLQ (POST /replay)
    SENT --> [*]
```

---

<a id="pt-7-concorrencia"></a>
## 7. Concorrência na Store, `switchMap` e Page Visibility

- **Pipelines persistentes com `switchMap`:** trocas rápidas de aba de status, página ou drawer de auditoria cancelam automaticamente requisições anteriores, evitando race conditions de respostas antigas.
- **Reabastecimento de abas filtradas:** ao receber um evento SSE que retira uma linha do filtro ativo (ex.: `QUEUED -> SENT` na aba `QUEUED`), a linha some imediatamente e a store agenda um único reload debounced (`150 ms`) para recompor a página.
- **Isolamento de falhas em polling:** erros transitórios em `/api/workers` ativam o badge `Cluster telemetry degraded` sem apagar o banner de feedback da última ação do operador.
- **Pausa automática em aba oculta:** quando `document.visibilityState === 'hidden'`, o polling de `5 s` e o relógio de staleness de `3 s` pausam, sincronizando imediatamente ao retornar para a aba.

---

<a id="pt-8-sse"></a>
## 8. Ciclo de Vida SSE e Reconexão com Backoff Equal-Jitter

[`DispatchSseAdapter`](src/app/infrastructure/sse/dispatch-sse.adapter.ts) escuta todos os eventos nomeados da `dispatch-api` (`CONNECTED`, `HEARTBEAT` e os 6 `MESSAGE_*`), ignora payloads malformados com segurança e aplica **backoff exponencial com Equal-Jitter** (`1 s` até `15 s`, sempre dentro de `[ceiling/2, ceiling]`) para evitar tempestades sincronizadas de reconexão entre múltiplas abas abertas, resetando o contador no primeiro `CONNECTED` ou `HEARTBEAT`.

$$\text{delay}(n) = \text{round}\!\left(\frac{C_n}{2} + u \cdot \frac{C_n}{2}\right), \quad C_n = \min\!\left(\text{maxDelayMs},\; \text{baseDelayMs} \cdot 2^{n}\right), \quad u \in [0, 1]$$

```mermaid
sequenceDiagram
  autonumber
  participant Page as ConsolePage
  participant Store as DispatchStore
  participant SSE as DispatchSseAdapter
  participant Nginx as Nginx (/api/events)
  participant API as dispatch-api

  Page->>Store: initialize()
  Store->>SSE: connect()
  SSE->>Nginx: GET /api/events (EventSource)
  Nginx->>API: Proxy HTTP/1.1 sem buffer + X-Correlation-ID
  API-->>SSE: event: CONNECTED { timestamp }
  SSE-->>Store: pacote CONNECTED (tentativa = 0)
  API-->>SSE: event: MESSAGE_SENT { messageId, status, attemptCount, workerId }
  SSE-->>Store: pacote DISPATCH_EVENT
  Store->>Store: canTransitionMonotonically(atual, proximo, tentativas)
  Store->>Store: debounceTime(150ms) e sync de cluster + lista filtrada
  alt Stream cai ou dispatch-api reinicia
    Nginx--xSSE: onerror
    SSE-->>Store: STATE_CHANGE (RECONNECTING)
    SSE->>SSE: computeJitteredBackoffMs() em [ceiling/2, ceiling]
    SSE->>Nginx: Reconecta, Nginx re-resolve dispatch-api via 127.0.0.11
  end
```

---

<a id="pt-9-contrato-rest"></a>
## 9. Contrato REST, `Idempotency-Key` e Erros RFC 9457

- `POST /api/messages` envia o header opcional `Idempotency-Key` e diferencia `202 Accepted` (novo envio) de `200 OK` + `X-Idempotency-Replayed: true` (replay idempotente deduplicado sem inflar `totalElements`).
- `POST /api/messages/batch` envia lotes de `1..100` mensagens compartilhando o mesmo `correlationId`.
- [`toProblemDetailError`](src/app/infrastructure/http/problem-detail.mapper.ts) normaliza erros `400` (com lista de campos `errors`), `404`, `409` (`currentStatus`), `422` (`idempotencyKey`), `429` (rate limit do Nginx), `502/503/504` e falhas de rede `status: 0`, preservando o `X-Correlation-ID` em todos os cenários.

---

<a id="pt-10-design-a11y"></a>
## 10. Design System Monocromático, Night Mode e WCAG 2.1 AA

O console adota uma **paleta monocromática estrita** em **Light Mode** (`#fafafa` / `#ffffff` / `#0a0a0a`) e **Night Mode** (`#0a0a0a` / `#121212` / `#f5f5f5`), sem fundos pastéis decorativos e sem fontes externas (preservando `CSP: font-src 'self'`). A cor entra apenas em dots de `6 px` e alertas acionáveis (`DEAD_LETTER`, tentativas falhas e `Replay DLQ`). Toda a interface passa com **0 violações WCAG 2.1 Level A e AA** no `@axe-core/playwright` em **Light Mode e Night Mode**.

---

<a id="pt-11-falhas"></a>
## 11. Matriz de Cenários de Falha e Resiliência no Cliente

| # | Cenário de Falha | Comportamento Esperado | Garantia do Postyard Frontend |
|---|---|---|---|
| **1** | **Container `dispatch-api` reinicia** | Sem `502` permanente por IP em cache | `resolver 127.0.0.11 valid=10s` + `resolver_timeout 2s` re-resolve o upstream dinamicamente |
| **2** | **Backend offline ao carregar a página** | Console segue utilizável com status claro | `toProblemDetailError` exibe `Service Unavailable` e limpa sozinho no próximo heartbeat SSE ou sync de cluster |
| **3** | **Erro transitório no polling do cluster** | Alerta de formulário/replay não pode sumir | Isolado no badge `Cluster telemetry degraded`, preservando `lastFeedback` |
| **4** | **Queda de SSE / timeout ocioso do proxy** | Sem tempestade de reconexão nem `EventSource` vazado | Backoff exponencial equal-jitter (`1s..15s`) + `close()` determinístico no unsubscribe |
| **5** | **Evento SSE fora de ordem após `SENT`** | Mensagem entregue nunca regride | `canTransitionMonotonically` rejeita saída de `SENT` ou `attemptCount` menor |
| **6** | **Rate limit do Nginx (`429`)** | Feedback acionável com trace ID | Mapeado para `Rate Limit Exceeded` lendo o header `X-Correlation-ID` do Nginx |
| **7** | **`Idempotency-Key` repetida (mesmo payload)** | Sem linha duplicada nem total inflado | Detecta `200 OK` + `X-Idempotency-Replayed: true`, exibe banner informativo e preserva `totalElements` |
| **8** | **`Idempotency-Key` repetida (payload diferente)** | Explicar o conflito | Interpreta RFC 9457 `422` com `idempotencyKey`, `detail` e `correlationId` |
| **9** | **Replay em linha fora da DLQ (`409`)** | Explicar transição inválida | Exibe `409 Invalid Replay State` preservando `currentStatus` e `correlationId` |
| **10** | **Lote inválido (`0` ou `101`)** | Bloquear lote sem bloquear envio individual | `onDispatchSingle()` valida os campos individuais independentemente de `batchCount` |
| **11** | **`localStorage` restrito (modo privado)** | App deve iniciar sem lançar exceção | `resolveInitialTheme` e `persistTheme` protegem o acesso com `try/catch` |
| **12** | **Operador troca de aba** | Evitar tráfego em segundo plano | Pausa o polling de `5 s` e o relógio de `3 s` enquanto oculto; sincroniza ao voltar |

---

<a id="pt-12-testes"></a>
## 12. Pirâmide de Testes Automatizados (Vitest e Playwright)

- **Gate estático:** `bash scripts/check-hygiene.sh` (`<= 500 LOC`, `0` arquivos separados, Clean Architecture OK) + `npm run typecheck` (`0` erros).
- **Vitest (`npm run test:coverage`):** **14 suítes / 67 testes aprovados** com **`96.74%` statements**, **`92.28%` branches**, **`86.20%` functions** e **`97.05%` lines** (thresholds obrigatórios no CI: `90% / 85% / 80% / 90%`). O catálogo completo das 14 suítes está no [Apêndice Técnico A](#en-20-appendix-a).
- **Playwright Chromium + Axe (`e2e/`):** **10 testes containerizados** (UAT caixa-preta, WCAG 2.1 AA em Light & Dark, navegação por teclado e headers de segurança/CSP do Nginx) + **1 teste E2E ao vivo** (`e2e/live-stack.spec.ts`) e [`scripts/verify-e2e.sh`](scripts/verify-e2e.sh) validados contra `postyard-backend --scale delivery-worker=3` e Mailpit.

---

<a id="pt-13-docker-nginx"></a>
## 13. Containerização de Borda e Hardening Nginx

- Imagem multi-stage `node:22-alpine` -> **`alpine:3.24` + `nginx 1.30.9-r0`** com **`27.4 MB`** e **0 CVEs CRITICAL/HIGH** no Trivy.
- Usuário não-root dedicado `postyard` (`UID/GID 1001:1001`), `read_only: true`, `tmpfs` dedicados (`/tmp` e `/var/cache/nginx`), `cap_drop: [ALL]`, `no-new-privileges:true`, `mem_limit: 128m` e `cpus: 0.5`.
- Proxy `/api/` com `resolver 127.0.0.11 valid=10s`, `resolver_timeout 2s`, `limit_req_zone` (`20r/s`, burst `40`), `client_max_body_size 128k`, `/api/events` com `proxy_buffering off` e `X-Correlation-ID` canônico sem duplicidade. Os arquivos completos estão no [Apêndice Técnico C](#en-22-appendix-c).

---

<a id="pt-14-cicd"></a>
## 14. Pipeline CI/CD e Governança de Supply-Chain

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) executa 3 jobs (`hygiene-gate`, `verify-app` e `container-security`) com todas as GitHub Actions pinadas pelo SHA completo de commit, validando arquitetura, tipagem estrita, cobertura Vitest `>= 90%`, build de produção, Playwright UAT + WCAG Light/Dark em container hardened e scan Trivy.

---

<a id="pt-15-estrutura-stack"></a>
## 15. Estrutura do Repositório e Stack Tecnológica

Angular `^22.1.2` (Zoneless + Signals + Standalone SFCs), TypeScript `~6.0.2` (`strict`), RxJS `~7.8.0`, Vitest `^5.1.2` + `@vitest/coverage-v8` + `jsdom`, Playwright `^1.66.1` + `@axe-core/playwright`, Alpine `3.24` + `nginx 1.30.9-r0` (`UID 1001`) e Docker Compose V2.

```text
postyard-frontend/
├── .github/workflows/ci.yml              # Hygiene, Vitest coverage, Playwright e Trivy com actions pinadas por SHA
├── docs/                                 # ARCHITECTURE, IMPLEMENTATION_PLAN, ADR-004 e screenshots
├── e2e/                                  # acceptance, accessibility-security e live-stack (Playwright)
├── nginx/                                # nginx.conf, security-headers.conf e default.conf
├── scripts/                              # check-hygiene.sh e verify-e2e.sh
├── src/app/
│   ├── app.ts / app.config.ts / app.routes.ts
│   ├── domain/                           # models/ e utils/ (TypeScript puro)
│   ├── application/                      # ports/ e store/ (Signal store)
│   ├── infrastructure/                   # http/ (RFC 9457) e sse/ (EventSource com jitter)
│   └── presentation/console/             # ConsolePage + 6 widgets SFC desacoplados
├── Dockerfile                            # node:22-alpine -> alpine:3.24 + nginx 1.30
├── compose.yaml                          # Container de borda atrelado a postyard_edge_net
├── proxy.conf.json                       # Proxy de dev (/api e /api/events -> :8080)
└── angular.json                          # Budgets de producao e thresholds de cobertura
```

---

<a id="pt-16-como-executar"></a>
## 16. Como Executar, Scripts, E2E Ao Vivo e Variáveis de Ambiente

```bash
# 1. Subir primeiro o postyard-backend (cria a rede compartilhada `postyard_edge_net`)
# Em ../Projetos Java/postyard-backend:
docker compose up --build --scale delivery-worker=3

# 2. Subir o postyard-frontend atrás do proxy reverso Nginx hardened
docker compose up --build

# 3. Acessar no navegador
# Console: http://localhost:8088 (ou http://localhost:4200 com `npm start`)
# Mailpit: http://localhost:8025
```

```bash
# Gates locais de qualidade e verificação E2E ao vivo
bash scripts/check-hygiene.sh
npm run typecheck
npm run test:coverage
npm run build
npm run test:e2e
bash scripts/verify-e2e.sh
```

A tabela completa de variáveis de ambiente está na [Seção 17 em inglês](#en-17-getting-started).

---

<a id="pt-17-decisoes"></a>
## 17. Decisões Arquiteturais e Escopo Deliberado

- **Angular Signals + `DispatchStore` no lugar de NgRx:** evita boilerplate de actions/reducers em um console focado, mantendo abstração por portas de Clean Architecture e cancelamento `switchMap`.
- **SSE (`/api/events`) em vez de WebSockets:** fluxo estritamente unidirecional (`servidor -> navegador`) sobre HTTP/1.1 sem protocolo extra de broker.
- **Rota raiz eager (`ConsolePage`):** remove waterfall desnecessário de chunk lazy em uma SPA de console único mantendo `92.68 KB` de transferência.
- **`alpine:3.24` + `nginx` (`UID 1001`) no lugar de `nginx-unprivileged`:** zerou CVEs no Trivy, evitou colisão de UID com `klogd` e reduziu a imagem de `74.1 MB` para `27.4 MB`.

---

<a id="pt-18-runbooks"></a>
## 18. Runbooks Operacionais de SRE e Troubleshooting

- **Console exibindo `SSE Stream: RECONNECTING` ou `Cluster telemetry degraded`:** confirme que o `postyard-backend` está ativo na rede `postyard_edge_net`, valide `GET http://localhost:8088/api/workers` e filtre `corr="..."` em `docker logs postyard-frontend`.
- **Erro `502 Bad Gateway` rodando `docker run` avulso:** o `resolver 127.0.0.11` depende de uma rede bridge definida pelo usuário (`docker compose up` ou `--network <rede>`).
- **HTTP `429 Rate Limit Exceeded` em teste de carga:** utilize o disparo em lote (`1..100` e-mails em 1 requisição) em vez de rajadas acima de `20 req/s` (`burst=40`) em `/api/messages`.
- **Acúmulo de mensagens em `DEAD_LETTER`:** filtre a aba `DEAD LETTER`, inspecione o erro SMTP no **Audit Log**, valide o Mailpit em `:8025/readyz` e acione **Replay DLQ**.

---

<a id="pt-19-resumo-autor"></a>
## 19. Resumo do Quality Gate, Roadmap e Autor

- **Gate verificado:** `<= 500 LOC/arquivo` · `0` split files · `0` erros `tsc` · `67/67` Vitest (`96.74%` stmts / `97.05%` lines) · `10/10` Playwright + Axe (`0` violações WCAG 2.1 AA em Light & Dark) · `27.4 MB` Alpine 3.24 (`0` CVEs Trivy).
- **Documentação adicional:** [Architecture Specification](docs/ARCHITECTURE.md) · [Pragmatic Implementation Plan](docs/IMPLEMENTATION_PLAN.md) · [ADR-004](docs/adr/ADR-004-nginx-edge-proxy-and-zoneless-sse.md).

**Autor:** Yuri Vieira<br>
**GitHub:** [https://github.com/DevYuriVieira](https://github.com/DevYuriVieira)


---

<a id="pt-20-apendice-a"></a>
## 20. Apêndice Técnico A: Catálogo Completo das 14 Suítes Vitest e 3 Specs Playwright

### 20.1 Catálogo das 14 Suítes Vitest (`67 / 67` Aprovados)

| # | Arquivo de Spec (`src/...`) | Categoria | Testes | Invariantes Verificadas |
|---:|---|---|---:|---|
| 1 | `src/app/app.spec.ts` | Shell e Tema | 3 | Montagem do shell, texto do cabeçalho, toggle Light/Dark, `data-theme`, `aria-pressed`, restauração via `localStorage` |
| 2 | `src/app/domain/models/message.model.spec.ts` | Domínio White-Box | 5 | Imutabilidade do terminal `SENT`, transições para frente, replay `DEAD_LETTER -> QUEUED`, rejeição de eventos fora de ordem |
| 3 | `src/app/domain/utils/time-format.spec.ts` | Util de Domínio | 1 | Saída de relógio 24h via `Intl.DateTimeFormat` em cache e fallback `--:--:--` para data inválida |
| 4 | `src/app/application/store/dispatch.store.spec.ts` | Concorrência da Store | 11 | Hidratação inicial, cancelamento `switchMap`, troca de detalhe, SSE monotônico, reabastecimento de aba filtrada, coalescência de `150 ms`, totais com idempotência, erros `409`, isolamento de polling degradado, pausa/retomada por visibilidade e liveness após `disconnect()` |
| 5 | `src/app/infrastructure/http/dispatch-http.adapter.spec.ts` | Contrato HTTP | 7 | Header `Idempotency-Key` e `X-Idempotency-Replayed`, query params de status/página/tamanho, IDs com URL-encoding, mapeamento `404`/`400`/`429`, endpoints de lote e cluster |
| 6 | `src/app/infrastructure/http/problem-detail.mapper.spec.ts` | Mapper White-Box | 6 | Erros não HTTP, `status: 0` offline, filtragem de `errors`, `currentStatus` (`409`), `idempotencyKey` (`422`), títulos de `429`/`502`/`503`/`504` |
| 7 | `src/app/infrastructure/sse/dispatch-sse.adapter.spec.ts` | Resiliência SSE | 4 | Limites equal-jitter `[ceiling/2, ceiling]`, `CONNECTED`, `HEARTBEAT` e os 6 eventos nomeados, JSON malformado, reset do backoff e teardown no unsubscribe |
| 8 | `src/app/presentation/console/console-page.spec.ts` | Integração de Página | 4 | Hidratação de KPIs/workers/SSE, banner `role="alert"` com dismiss, `role="status"` polido, badge de telemetria degradada |
| 9 | `src/app/presentation/console/components/compose-form.spec.ts` | Formulário Black-Box | 8 | Payload com trim e `Idempotency-Key`, chave em branco vira `null`, validações de limite (`180`/`128`), gerar/limpar UUID, `aria-invalid`/`aria-describedby`, lote `1..100` e isolamento do envio individual, estados desabilitados |
| 10 | `src/app/presentation/console/components/queue-metrics.spec.ts` | Widget Unit | 2 | Contagem pendente (`queued + processing`), classe de alerta DLQ, URL do Mailpit derivada do hostname |
| 11 | `src/app/presentation/console/components/worker-strip.spec.ts` | Widget Zoneless | 4 | Hostnames e contagens, transição `HEALTHY -> STALE` no limite de `12 s`, timestamps inválidos, orientação de escala vazia |
| 12 | `src/app/presentation/console/components/status-filter-tabs.spec.ts` | Widget A11y | 1 | `aria-selected`, roving `tabindex`, seleção por clique e teclas não navegacionais ignoradas |
| 13 | `src/app/presentation/console/components/message-table.spec.ts` | Ledger Black-Box | 8 | Cabeçalhos `scope="col"`, `SIM FAIL`, botão de replay só na DLQ, abas por Arrow/Home/End, cópia de Trace ID com timer `Copied!`, toggle de auditoria, `Replaying...`, limites de paginação, estados de loading/vazio |
| 14 | `src/app/presentation/console/components/attempt-audit-drawer.spec.ts` | Drawer Unit | 3 | Metadados da mensagem, `lastError`, tentativas com outcome e duração, estados de loading e espera |

### 20.2 Suíte Playwright Chromium (`e2e/`)

| Spec | Testes | Escopo |
|---|---:|---|
| [`e2e/acceptance.spec.ts`](e2e/acceptance.spec.ts) | 6 | UAT com mocks stateful: SSE + 3 workers + link Mailpit, deduplicação por `Idempotency-Key`, lote de 30, filtro `DEAD LETTER` + auditoria + replay, validação cliente + alerta RFC 9457, transição SSE sem reload |
| [`e2e/accessibility-security.spec.ts`](e2e/accessibility-security.spec.ts) | 4 | Zero violações WCAG 2.1 AA no console padrão e com drawer + alerta em **Light e Night Mode**, navegação por `Tab`, headers de segurança/CSP/correlação/cache no Nginx |
| [`e2e/live-stack.spec.ts`](e2e/live-stack.spec.ts) | 1 | Verificação ao vivo contra `postyard-backend` (`--scale delivery-worker=3`), `postyard-frontend` (`:8088`) e Mailpit (`:8025`) |

---

<a id="pt-21-apendice-b"></a>
## 21. Apêndice Técnico B: Tokens do Design System, Matriz WAI-ARIA e Orçamentos

### 21.1 Tokens Monocromáticos (`src/app/app.ts`)

| Token | Light Mode | Night Mode | Uso |
|---|---|---|---|
| `--py-bg-canvas` | `#fafafa` | `#0a0a0a` | Fundo da página e inset da tabela |
| `--py-bg-surface` | `#ffffff` | `#121212` | Cards, topbar, inputs e botões |
| `--py-bg-subtle` | `#f5f5f5` | `#1a1a1a` | Trilho das abas, badges e chips de código |
| `--py-border-subtle` | `#e5e5e5` | `#242424` | Bordas de card e linhas da tabela |
| `--py-border-strong` | `#d4d4d4` | `#383838` | Bordas de controles interativos |
| `--py-text-primary` | `#0a0a0a` | `#f5f5f5` | Títulos, valores e texto principal |
| `--py-text-secondary` | `#525252` | `#b8b8b8` | Subtítulos, metadados e abas inativas |
| `--py-text-muted` | `#666666` | `#9e9e9e` | Cabeçalhos de tabela e legendas |
| `--py-ink-solid` / `--py-ink-fg` | `#0a0a0a` / `#ffffff` | `#f5f5f5` / `#0a0a0a` | CTA primário e marca |
| `--py-signal-ok` | `#15803d` | `#4ade80` | Dot de ativo/enviado |
| `--py-signal-warn` | `#a16207` | `#fbbf24` | Dot de retry, stale e reconexão |
| `--py-signal-err` | `#b91c1c` | `#f87171` | `DEAD_LETTER`, tentativas falhas e `Replay DLQ` |

### 21.2 Matriz de Teclado e Landmarks WAI-ARIA

| Superfície | Papel ARIA / Atributos | Comportamento de Teclado |
|---|---|---|
| **Alternador de Tema** | `aria-pressed`, `aria-label` dinâmico | `Enter` / `Space` alterna Light e Night Mode |
| **Banner de Feedback** | `role="alert"` + `aria-live="assertive"` (erro) ou `role="status"` + `aria-live="polite"` | Anunciado automaticamente; dispensável por botão focável |
| **Abas de Status** | `role="tablist"`, `role="tab"`, `aria-selected`, roving `tabindex`, `aria-controls` | `ArrowRight` / `ArrowLeft` circulam; `Home` / `End` vão ao primeiro/último |
| **Delivery Ledger** | `role="tabpanel"`, `aria-labelledby`, `<caption class="sr-only">`, `<th scope="col">` | `Audit Log` expõe `aria-expanded`; botão de Trace ID expõe o ID completo |
| **Inputs do Compositor** | `<label for>` explícito, `aria-invalid`, `aria-describedby` | Erros de validação ligados programaticamente a cada campo |

### 21.3 Orçamentos de Bundle e Cobertura (`angular.json`)

| Gate | Limite Configurado | Valor Observado | Status |
|---|---|---|:---:|
| **Bundle inicial (aviso / erro)** | `380 kB` / `450 kB` | `368.33 kB` bruto (`92.66 kB` transferidos) | PASS |
| **Estilo por componente** | `16 kB` aviso / `24 kB` erro | `0` avisos | PASS |
| **Thresholds de cobertura Vitest** | `90%` stmts, `85%` branches, `80%` funcs, `90%` lines | `96.74%`, `92.28%`, `86.20%`, `97.05%` | PASS |

---

<a id="pt-22-apendice-c"></a>
## 22. Apêndice Técnico C: Blueprint da Borda Hardened (`Dockerfile`, Nginx e Compose)

### 22.1 [`Dockerfile`](Dockerfile) Multi-Stage

```dockerfile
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
```

### 22.2 Headers de Segurança Canônicos ([`nginx/security-headers.conf`](nginx/security-headers.conf))

```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'self'; base-uri 'self'; object-src 'none'" always;
add_header X-Correlation-ID $correlation_id always;
```

### 22.3 DNS Dinâmico, Rate Limit e SSE sem Buffer ([`nginx/default.conf`](nginx/default.conf))

```nginx
limit_req_zone $binary_remote_addr zone=postyard_api:10m rate=20r/s;

server {
    listen 8080;
    resolver 127.0.0.11 valid=10s ipv6=off;
    resolver_timeout 2s;

    location = /api/events {
        set $dispatch_upstream http://dispatch-api:8080;
        proxy_pass $dispatch_upstream;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_hide_header X-Correlation-ID;
        proxy_buffering off;
        proxy_read_timeout 3600s;
    }

    location /api/ {
        limit_req zone=postyard_api burst=40 nodelay;
        client_max_body_size 128k;
        set $dispatch_upstream http://dispatch-api:8080;
        proxy_pass $dispatch_upstream;
        proxy_hide_header X-Correlation-ID;
    }
}
```

---

<a id="pt-23-apendice-d"></a>
## 23. Apêndice Técnico D: Trechos do Código da Store, SSE e Mapper de Erros

### 23.1 Pipelines `switchMap` Persistentes ([`dispatch.store.ts`](src/app/application/store/dispatch.store.ts))

Os pipelines de consulta ficam em `pipelineSubscriptions` e sobrevivem ao `disconnect()`, então mudanças de filtro e página continuam cancelando chamadas HTTP superadas:

```ts
this.pipelineSubscriptions.add(
  this.messageLoad$
    .pipe(
      switchMap(({ page, showLoading }) => {
        if (showLoading) {
          this.isLoadingState.set(true);
        }
        return this.gateway
          .listMessages({ status: this.statusFilterState(), page, size: this.pageSizeState() })
          .pipe(
            finalize(() => {
              if (showLoading) {
                this.isLoadingState.set(false);
              }
            }),
            catchError((error: unknown) => {
              this.recordError(error, 'Failed to load messages.');
              return EMPTY;
            }),
          );
      }),
    )
    .subscribe((response) => {
      this.messagesState.set(response.items);
      this.pageState.set(response.page);
      this.totalElementsState.set(response.totalElements);
      this.totalPagesState.set(response.totalPages);
    }),
);
```

### 23.2 Merge Monotônico de Eventos SSE

Eventos que fariam uma mensagem entregue regredir são descartados antes de qualquer escrita em signal:

```ts
private mergeEventIntoMessage(current: Message, event: DispatchEvent): Message {
  if (!canTransitionMonotonically(current.status, event.status, current.attemptCount, event.attemptCount)) {
    return current;
  }
  return {
    ...current,
    status: event.status,
    workerId: event.workerId ?? current.workerId,
    attemptCount: event.attemptCount,
    lastError: event.lastError,
    updatedAt: event.timestamp,
    sentAt: event.status === 'SENT' ? event.timestamp : current.sentAt,
  };
}
```

### 23.3 Normalização RFC 9457 ([`problem-detail.mapper.ts`](src/app/infrastructure/http/problem-detail.mapper.ts))

| Classe de Falha | Título Mapeado | Observações |
|---|---|---|
| `error.status === 0` | `Service Unavailable` | Falha de rede ou CORS; header `X-Correlation-ID` usado como fallback de trace |
| `429` | `Rate Limit Exceeded` | `limit_req_zone` do Nginx, sem corpo JSON esperado |
| `502`, `503`, `504` | `Gateway Unavailable` | Falha de upstream; a página HTML crua nunca é exibida |
| Demais status | `HTTP <status>` | Usado apenas quando o corpo não traz `title` RFC 9457 |

---

<a id="pt-24-apendice-e"></a>
## 24. Apêndice Técnico E: Workflow de CI, Gate de Cobertura e Runner Playwright

### 24.1 Thresholds de Cobertura Obrigatórios ([`angular.json`](angular.json))

```json
"coverageThresholds": {
  "statements": 90,
  "branches": 85,
  "functions": 80,
  "lines": 90
}
```

### 24.2 Job de Verificação do Container Hardened ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))

O job `container-security` executa a imagem real em uma bridge definida pelo usuário, somente leitura e sem nenhuma capability, e aponta o Playwright para ela:

```yaml
- name: Run hardened container on user bridge and execute Playwright
  run: |
    docker network create postyard_ci_net
    docker run -d --name postyard-frontend-ci \
      --network postyard_ci_net \
      --add-host=dispatch-api:127.0.0.1 \
      --read-only \
      --tmpfs /tmp:mode=1777 \
      --tmpfs /var/cache/nginx:uid=1001,gid=1001,mode=0755 \
      --cap-drop=ALL \
      --security-opt=no-new-privileges:true \
      -p 18088:8080 \
      postyard-frontend:ci
    PLAYWRIGHT_BASE_URL=http://127.0.0.1:18088 \
    PLAYWRIGHT_CHECK_EDGE_HEADERS=true \
    npx playwright test e2e/acceptance.spec.ts e2e/accessibility-security.spec.ts
```

---

<a id="pt-25-apendice-f"></a>
## 25. Apêndice Técnico F: Checklist de Produção e Matriz de Verificação Responsiva

| Item de Verificação | Comando / Artefato | Status Verificado |
|---|---|---|
| **Gate de Higiene e Arquitetura** | `bash scripts/check-hygiene.sh` | **PASS** (`<= 500` LOC, `0` arquivos separados, fronteiras de camada) |
| **Compilação TypeScript Strict** | `npm run typecheck` | **PASS** (`0` erros) |
| **Suíte Unitária e de Componentes** | `npm run test:coverage` | **PASS** (`14/14` suítes, `67/67` testes, `96.74%` statements) |
| **Bundle de Produção** | `npm run build` | **PASS** (`368.33 kB` bruto, `92.66 kB` transferidos, `0` avisos) |
| **UAT e WCAG em Container Hardened** | Playwright contra a imagem Alpine read-only | **PASS** (`10/10`, `0` violações WCAG 2.1 AA em Light e Dark) |
| **Integração ao Vivo** | `scripts/verify-e2e.sh` + `e2e/live-stack.spec.ts` | Executada contra `postyard-backend --scale delivery-worker=3` + Mailpit antes da PR #4 |
| **Scan de Vulnerabilidades da Imagem** | Trivy `CRITICAL,HIGH` | **PASS** (`0` achados na imagem Alpine 3.24) |

### Verificação de Overflow Horizontal (Chromium, Night Mode, ledger populado)

| Viewport | Overflow Horizontal | Observações |
|---|:---:|---|
| `1440 x 900` Desktop | **0 px** | Compositor e workers dividem a mesma linha |
| `768 x 1024` Tablet | **0 px** | Grid de workspace em coluna única |
| `390 x 844` Mobile | **0 px** | O ledger rola dentro de `.table-scroll`, a página não |
