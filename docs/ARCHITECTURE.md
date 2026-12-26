# Postyard Frontend - Architecture Specification

## 1. Engineering Constraints & Clean Architecture (100% TypeScript SFCs)

- **100% English:** Code, UI labels, models, tests, and docs.
- **100% TypeScript Single-File Components:** Every Angular 22 component declares inline `template` and inline `styles` inside `.ts` files. Do **not** create separate `.html`, `.css`, `.scss`, or `.js` files (keep only the minimal bundler-required `src/index.html`, with global tokens scoped cleanly in the root `App` component).
- **Clean Architecture & Clean Code:** Pure `domain` models, `application` signal store/use-case facades, `infrastructure` HTTP/SSE adapters, and focused `presentation` standalone components (`OnPush` + Zoneless Signals, no NgRx).
- **Max 500 LOC per File & Minimal Comments:** Small, cohesive files with self-documenting names; comments only for critical non-obvious invariants.

```text
src/app/
  app.ts                                  # Root standalone component (inline template + global theme tokens)
  domain/
    models/
      message.model.ts                    # Message, DeliveryAttempt, MessageStatus, BatchPayload
      worker.model.ts                     # ActiveWorker, QueueMetrics, DispatchEvent
  application/
    ports/
      dispatch-gateway.port.ts            # Abstract contract for REST + SSE gateway
    store/
      dispatch.store.ts                   # Signal-based store (messages, workers, metrics, statusFilter)
  infrastructure/
    http/
      dispatch-http.adapter.ts            # Typed HttpClient implementation (/api/messages, /api/workers, /replay)
    sse/
      dispatch-sse.adapter.ts             # EventSource SSE stream (/api/events) with auto-reconnect
  presentation/
    console/
      console-page.ts                     # Main dashboard orchestrator (inline template + styles)
      components/
        compose-form.ts                   # Reactive Form: single email, Idempotency-Key, simulateFailure + Batch 30
        worker-strip.ts                   # Live cards of scaled delivery-worker containers
        queue-metrics.ts                  # KPI bar: Pending, Retrying, Sent, Dead-Letter + Mailpit link
        message-table.ts                  # Filterable table + expandable DeliveryAttempt audit + Replay DLQ
```

---

## 2. Nginx Reverse Proxy Responsibilities (`nginx/default.conf`)

1. **Single Public Entrypoint:** Serves the compiled Angular 22 SPA and proxies `/api/*` directly to `http://dispatch-api:8080` across the shared Docker bridge `postyard_edge_net`.
2. **Edge Rate Limiting:** Applies `limit_req_zone` (`20 req/s`, burst `40`) on `/api/` to protect `dispatch-api` at the proxy boundary.
3. **Zero-Buffering SSE:** Dedicated `location = /api/events` disables `proxy_buffering`, sets `Connection ''` with HTTP/1.1, and extends `proxy_read_timeout` so real-time worker events flush immediately to the browser.
4. **Non-Root Security:** Runs `nginxinc/nginx-unprivileged:1.27-alpine` on port `8080` with `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and gzip compression.
