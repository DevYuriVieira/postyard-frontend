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
  app.routes.ts                           # Eager ConsolePage root route with wildcard fallback
  domain/
    models/
      message.model.ts                    # Message, DeliveryAttempt, MessageStatus, ProblemDetailError, monotonic guard
      worker.model.ts                     # ActiveWorker, QueueMetrics, ClusterState, DispatchEvent, SseStreamPacket
    utils/
      time-format.ts                      # Shared cached Intl.DateTimeFormat 24-hour clock formatter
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
        compose-form.ts                   # Reactive Form: single email, Idempotency-Key, simulateFailure + 1..100 batch
        worker-strip.ts                   # Live cards of scaled delivery-worker containers + zoneless stale clock
        queue-metrics.ts                  # KPI bar: Pending, Retrying, Sent, Dead-Letter + dynamic Mailpit link
        status-filter-tabs.ts             # WAI-ARIA 1.2 roving-tabindex status filter tablist (Arrow/Home/End keys)
        message-table.ts                  # Filterable ledger, one-click Trace ID copy, pagination, and Replay DLQ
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

1. **Single Public Entrypoint:** Serves the compiled Angular 22 SPA and proxies `/api/*` directly to `http://dispatch-api:8080` across `postyard_edge_net`, using Docker's embedded DNS (`resolver 127.0.0.11 valid=10s`) so `dispatch-api` container restarts never cause cached-IP `502` errors.
2. **Edge Rate Limiting & Payload Cap:** Applies `limit_req_zone` (`20 req/s`, burst `40`) and `client_max_body_size 128k` on `/api/` to protect `dispatch-api` at the proxy boundary.
3. **Zero-Buffering SSE & Trace Preservation:** Dedicated `location = /api/events` disables `proxy_buffering`, sets `Connection ''` with HTTP/1.1, extends `proxy_read_timeout`, preserves incoming `X-Correlation-ID` headers (`map $http_x_correlation_id $correlation_id`), and hides duplicate upstream headers.
4. **Hardened Non-Root Runtime & Caching:** Runs patched `nginx 1.30.9-r0` on `alpine:3.24` under dedicated UID/GID `1001:1001` (`postyard`) on port `8080` with `read_only: true`, `cap_drop: [ALL]`, `server_tokens off`, `Content-Security-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-cache` for `index.html`, `immutable` caching for hashed bundles, and `gzip_vary on`.
