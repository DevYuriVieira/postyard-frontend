# Postyard Frontend

[![Postyard Frontend CI](https://github.com/DevYuriVieira/postyard-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/DevYuriVieira/postyard-frontend/actions/workflows/ci.yml)

> **Live Dispatch & Scalable Worker Observability Console** built with **Angular 22** (100% TypeScript Single-File Components · Clean Architecture · Zoneless Signals · RxJS SSE) behind a hardened non-root **Alpine 3.24 + Nginx 1.30** edge reverse proxy.

Companion back-end repository: **[postyard-backend](https://github.com/DevYuriVieira/postyard-backend)** (Java 21 · Spring Boot 4.2.1 Event-Driven Microservices: `dispatch-api` + `delivery-worker` · PostgreSQL 17 · Redis 7 Streams · Mailpit · 3 Isolated Docker Networks).

---

## Engineering Standards

- **100% English:** Code, UI copy, routes, tests, documentation, and commits.
- **100% TypeScript Single-File Components:** Every Angular 22 component uses inline `template` and inline `styles` inside `.ts` files, with **zero** separate `.html`, `.css`, `.scss`, or `.js` files for components, styles, or tooling scripts.
- **Enforced Clean Architecture:** Strict separation across `domain`, `application`, `infrastructure`, and `presentation`, verified in CI by `scripts/check-hygiene.sh`.
- **File Size Limit:** Maximum **500 lines of code per file** (enforced in CI across `src/`, `e2e/`, `nginx/`, `scripts/`, `.github/`, and root configs).
- **Minimal Comments:** Self-documenting code; comments allowed only for critical non-obvious invariants.

---

## Origin & Modernization Reference

Inspired by **Chapter 6 (Multi-Container Email Sender with Nginx Reverse Proxy & Workers)** of the **Curso de Docker** by **Cod3r** (*Juracy Filho & Leonardo Leitão*, v1.0, 2017).

- **Angular 22 (100% TypeScript SFCs · Zoneless + Signals + `OnPush`):** Typed Reactive Forms for single & batch dispatch (`1..100` emails), `Idempotency-Key` generator & deduplication feedback, live status filters (`QUEUED`, `PROCESSING`, `RETRY_SCHEDULED`, `SENT`, `DEAD_LETTER`), failure simulation toggle, expandable SMTP attempt audit drawer, RFC 9457 `ProblemDetail` alerts, and one-click **Replay DLQ**.
- **Real-Time Worker Topology via SSE (`/api/events`):** Displays active scaled `delivery-worker` containers (`--scale delivery-worker=3`), live queue/stream depths, per-container processed counts, and zoneless heartbeat staleness tracking.
- **Hardened Non-Root Nginx Edge Proxy (`alpine:3.24` + patched `nginx 1.30.9-r0`, ~27 MB, 0 CRITICAL/HIGH Trivy CVEs):** Dedicated UID/GID `1001:1001` (`postyard`), `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, `limit_req_zone` rate limiting on `/api`, `Content-Security-Policy`, `Permissions-Policy`, single canonical `X-Correlation-ID`, immutable/no-cache asset headers, SPA fallback, and zero-buffering SSE proxy on `/api/events`.

---

## Edge & Data Flow

```mermaid
flowchart LR
  Browser["Browser (Angular 22 SPA)"] -->|"HTTP :8088"| Nginx["Hardened Nginx (UID 1001)\nStatic SPA + CSP + Rate Limit"]
  Nginx -->|"/api/* (REST)"| API["dispatch-api:8080\n(postyard_edge_net)"]
  Nginx -->|"/api/events (SSE · no buffer)"| API
  Browser -->|"Inspect Emails :8025"| Mailpit["Mailpit Inbox UI"]
```

---

## Quick Start (Connected to `postyard-backend`)

```bash
# 1. Start postyard-backend microservices first (creates shared network `postyard_edge_net`)
# In ../Projetos Java/postyard-backend:
docker compose up --build --scale delivery-worker=3

# 2. Start postyard-frontend behind the hardened Nginx reverse proxy
docker compose up --build

# 3. Open the live console
# Console: http://localhost:8088 (Nginx container) or http://localhost:4200 (dev)
# Mailpit: http://localhost:8025
```

---

## Verification & Testing Pyramid

```bash
# Code hygiene & Clean Architecture import boundary gate (<= 500 LOC, 0 split files)
bash scripts/check-hygiene.sh

# Strict TypeScript compilation + Vitest white-box & black-box suite with V8 coverage
npm run typecheck
npm run test:coverage

# Playwright Chromium black-box UAT, WCAG 2.1 AA (@axe-core/playwright), and edge security
npm run test:e2e

# Live containerized E2E verification against running postyard-backend (--scale delivery-worker=3)
bash scripts/verify-e2e.sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:8088 PLAYWRIGHT_CHECK_EDGE_HEADERS=true PLAYWRIGHT_LIVE_STACK=true npx playwright test
```

---

## Documentation & ADRs

- [Architecture Specification](docs/ARCHITECTURE.md)
- [Pragmatic Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [ADR-004: Hardened Nginx Edge Proxy & Angular 22 Zoneless SSE](docs/adr/ADR-004-nginx-edge-proxy-and-zoneless-sse.md)
