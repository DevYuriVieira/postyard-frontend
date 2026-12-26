# Postyard Frontend

> **Live Dispatch & Scalable Worker Observability Console** built with **Angular 22** (100% TypeScript Single-File Components · Clean Architecture · Zoneless Signals · RxJS SSE) behind an **Nginx Unprivileged Reverse Proxy**.

Companion back-end repository: **[postyard-backend](https://github.com/DevYuriVieira/postyard-backend)** (Java 21 · Spring Boot 4.2.1 Event-Driven Microservices: `dispatch-api` + `delivery-worker` · PostgreSQL 17 · Redis 7 · Mailpit · 3 Isolated Docker Networks).

---

## Engineering Standards

- **100% English:** Code, UI copy, routes, tests, documentation, and commits.
- **100% TypeScript Single-File Components:** Every Angular 22 component uses inline `template` and inline `styles` inside `.ts` files — **zero** separate `.html`, `.css`, `.scss`, or `.js` files for components, styles, or tooling scripts.
- **Clean Architecture & Clean Code:** Strict separation across `domain`, `application`, and `infrastructure`/`presentation` layers.
- **File Size Limit:** Maximum **500 lines of code per file**.
- **Minimal Comments:** Self-documenting code; comments allowed only for critical non-obvious invariants.

---

## Origin & Modernization Reference

Inspired by **Chapter 6 (Multi-Container Email Sender with Nginx Reverse Proxy & Workers)** of the **Curso de Docker** by **Cod3r** (*Juracy Filho & Leonardo Leitão*, v1.0, 2017).

- **Angular 22 (100% TypeScript SFCs · Zoneless + Signals + `OnPush`):** Reactive Forms for single & batch dispatch (`1..100` emails), live status filters (`QUEUED`, `PROCESSING`, `RETRY_SCHEDULED`, `SENT`, `DEAD_LETTER`), failure simulation toggle, and one-click **Replay DLQ**.
- **Real-Time Worker Topology via SSE (`/api/events`):** Displays active scaled `delivery-worker` containers (`--scale delivery-worker=3`), live queue depths, and per-container processed counts.
- **Hardened Nginx Edge Proxy (`nginxinc/nginx-unprivileged:1.27-alpine`):** Non-root on port `8080`, `limit_req_zone` rate limiting on `/api`, HTTP security headers, SPA fallback, and zero-buffering SSE proxy on `/api/events`.

---

## Edge & Data Flow

```mermaid
flowchart LR
  Browser["Browser (Angular 22 SPA)"] -->|"HTTP :8088"| Nginx["nginx-unprivileged\nStatic SPA + Rate Limit"]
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

# 2. Start postyard-frontend behind Nginx Reverse Proxy
docker compose up --build

# 3. Open the live console
# Console: http://localhost:8088 (Nginx container) or http://localhost:4200 (dev)
# Mailpit: http://localhost:8025
```

---

## Documentation & ADRs

- [Architecture Specification](docs/ARCHITECTURE.md)
- [Pragmatic Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [ADR-004: Nginx Unprivileged Edge Proxy & Angular 22 Zoneless SSE](docs/adr/ADR-004-nginx-edge-proxy-and-zoneless-sse.md)
