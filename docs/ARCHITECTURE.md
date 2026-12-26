# Postyard Frontend - Architecture Specification

## 1. Engineering Constraints & Clean Architecture (100% TypeScript SFCs)

- **100% English:** Code, UI labels, models, tests, and docs.
- **100% TypeScript Single-File Components:** Every Angular 22 component declares inline `template` and inline `styles` inside `.ts` files. Do **not** create separate `.html`, `.css`, `.scss`, or `.js` files (keep only the minimal bundler-required `src/index.html`, with global tokens and WCAG 2.1 AA focus/contrast tokens scoped cleanly in the root `App` component).
- **Clean Architecture & Clean Code:** Pure `domain` models, `application` signal store/ports (`switchMap`-guarded queries and debounced SSE reconciliation), `infrastructure` HTTP/SSE adapters (RFC 9457 `ProblemDetail` mapping + equal-jitter SSE reconnect), and focused `presentation` standalone components (`OnPush` + Zoneless Signals, no NgRx).
- **CI-Enforced Boundaries & Max 500 LOC per File:** `scripts/check-hygiene.sh` verifies `<= 500 LOC/file`, zero split `.html`/`.css`/`.scss`/`.js` files, and strict import direction (`domain` <- `application` <- `infrastructure` / `presentation`).

```text
src/app/
  app.ts                                  # Root standalone component (inline template + WCAG AA theme tokens)
  app.config.ts                           # Zoneless + HttpClient(fetch) + DI bindings for ports -> adapters
  app.routes.ts                           # Lazy-loaded ConsolePage root route
  domain/
    models/
      message.model.ts                    # Message, DeliveryAttempt, MessageStatus, ProblemDetailError, monotonic guard
      worker.model.ts                     # ActiveWorker, QueueMetrics, ClusterState, DispatchEvent, SseStreamPacket
  application/
    ports/
      dispatch-gateway.port.ts            # Segregated DispatchGatewayPort (REST) + DispatchStreamPort (SSE)
    store/
      dispatch.store.ts                   # Signal store (switchMap loads, debounced SSE sync, degraded poll isolation)
  infrastructure/
    http/
      problem-detail.mapper.ts            # RFC 9457 ProblemDetail + Nginx 429/5xx/network normalization
      dispatch-http.adapter.ts            # Typed HttpClient adapter (/api/messages, /batch, /replay, /api/workers)
    sse/
      dispatch-sse.adapter.ts             # Named EventSource stream (/api/events) with equal-jitter reconnect & teardown
  presentation/
    console/
      console-page.ts                     # Main dashboard orchestrator (SSE badge, RFC 9457 alerts, widgets)
      components/
        compose-form.ts                   # Reactive Form: single email, Idempotency-Key, simulateFailure + Batch 30
        worker-strip.ts                   # Live cards of scaled delivery-worker containers + zoneless stale clock
        queue-metrics.ts                  # KPI bar: Pending, Retrying, Sent, Dead-Letter + dynamic Mailpit link
        message-table.ts                  # Filterable ledger, trace badges, pagination, and Replay DLQ
        attempt-audit-drawer.ts           # Expandable per-attempt SMTP audit trail sub-component
e2e/
  acceptance.spec.ts                      # Playwright black-box user acceptance tests (UAT)
  accessibility-security.spec.ts          # WCAG 2.1 AA (@axe-core/playwright), keyboard nav, edge security headers
  live-stack.spec.ts                      # Live containerized E2E against postyard-backend + Mailpit
nginx/
  nginx.conf                              # Hardened main config (server_tokens off, /tmp pid, /var/cache/nginx temps)
  security-headers.conf                   # Shared CSP, Permissions-Policy, X-Content-Type-Options, X-Frame-Options, Trace ID
  default.conf                            # Reverse proxy (/api/, zero-buffer /api/events), rate limit, cache headers
scripts/
  check-hygiene.sh                        # <= 500 LOC, zero split files, Clean Architecture import boundary gate
  verify-e2e.sh                           # Live containerized curl/edge-proxy/SSE/RFC 9457/idempotency/Mailpit proof
```

---

## 2. Nginx Reverse Proxy Responsibilities (`nginx/`)

1. **Single Public Entrypoint:** Serves the compiled Angular 22 SPA and proxies `/api/*` directly to `http://dispatch-api:8080` across the shared Docker bridge `postyard_edge_net`.
2. **Edge Rate Limiting:** Applies `limit_req_zone` (`20 req/s`, burst `40`) on `/api/` to protect `dispatch-api` at the proxy boundary.
3. **Zero-Buffering SSE:** Dedicated `location = /api/events` disables `proxy_buffering`, sets `Connection ''` with HTTP/1.1, extends `proxy_read_timeout`, and uses `proxy_hide_header X-Correlation-ID` so Nginx emits a single canonical correlation header.
4. **Hardened Non-Root Runtime & Caching:** Runs patched `nginx 1.30.9-r0` on `alpine:3.24` under dedicated UID/GID `1001:1001` (`postyard`) on port `8080` with `read_only: true`, `cap_drop: [ALL]`, `server_tokens off`, `Content-Security-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-cache` for `index.html`, `immutable` caching for hashed bundles, and `gzip_vary on`.
