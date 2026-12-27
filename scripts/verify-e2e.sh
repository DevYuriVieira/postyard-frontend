#!/usr/bin/env bash
set -euo pipefail

FRONTEND_URL="${FRONTEND_URL:-http://127.0.0.1:${FRONTEND_PORT:-8088}}"
MAILPIT_URL="${MAILPIT_URL:-http://127.0.0.1:${MAILPIT_UI_PORT:-8025}}"
EXPECTED_WORKERS="${EXPECTED_WORKERS:-3}"
TIMEOUT_SECONDS="${E2E_TIMEOUT_SECONDS:-60}"
CORRELATION_ID="frontend-e2e-$(date +%s)"
IDEMPOTENCY_KEY="e2e-idem-$(date +%s)"

wait_for_url() {
  local url="$1"
  local label="$2"
  local elapsed=0
  while (( elapsed < TIMEOUT_SECONDS )); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done
  echo "[e2e] Timed out waiting for ${label} at ${url}" >&2
  return 1
}

echo "[e2e] Verifying containerized Nginx SPA, CSP, cache, and security headers at ${FRONTEND_URL}..."
wait_for_url "${FRONTEND_URL}/" "postyard-frontend"

spa_headers=$(curl -fsSI "${FRONTEND_URL}/" | tr -d '\r')
grep -qi "X-Content-Type-Options: nosniff" <<< "$spa_headers"
grep -qi "X-Frame-Options: SAMEORIGIN" <<< "$spa_headers"
grep -qi "Referrer-Policy: strict-origin-when-cross-origin" <<< "$spa_headers"
grep -qi "Permissions-Policy: camera=()" <<< "$spa_headers"
grep -qi "Content-Security-Policy: default-src 'self'" <<< "$spa_headers"
grep -qi "Cache-Control: no-cache" <<< "$spa_headers"
grep -qi "X-Correlation-ID:" <<< "$spa_headers"
echo "[e2e] SPA headers, CSP, cache policy, and X-Correlation-ID verified."

echo "[e2e] Verifying >= ${EXPECTED_WORKERS} scaled delivery-worker replicas through Nginx /api/workers..."
elapsed=0
active_workers=0
while (( elapsed < TIMEOUT_SECONDS )); do
  active_workers=$(
    curl -fsS "${FRONTEND_URL}/api/workers" |
      node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log((d.workers || []).length);"
  )
  if (( active_workers >= EXPECTED_WORKERS )); then
    break
  fi
  sleep 2
  elapsed=$((elapsed + 2))
done
if (( active_workers < EXPECTED_WORKERS )); then
  echo "[e2e] Expected >= ${EXPECTED_WORKERS} workers via proxy, saw ${active_workers}" >&2
  exit 1
fi
api_corr_count=$(curl -fsSI "${FRONTEND_URL}/api/workers" | tr -d '\r' | grep -ci "^X-Correlation-ID:" || true)
if [[ "$api_corr_count" != "1" ]]; then
  echo "[e2e] Expected exactly 1 X-Correlation-ID header on /api/workers, got ${api_corr_count}" >&2
  exit 1
fi
echo "[e2e] Observed ${active_workers} live worker replicas and single canonical X-Correlation-ID."

echo "[e2e] Verifying zero-buffered SSE CONNECTED handshake at ${FRONTEND_URL}/api/events..."
sse_sample=$(curl -sS --max-time 5 -N "${FRONTEND_URL}/api/events" || true)
if ! grep -q "event:CONNECTED" <<< "$sse_sample"; then
  echo "[e2e] Expected event:CONNECTED from SSE endpoint, received: ${sse_sample}" >&2
  exit 1
fi
echo "[e2e] SSE zero-buffer stream verified."

echo "[e2e] Verifying RFC 9457 ProblemDetail validation error through Nginx..."
problem_resp=$(curl -sS -w "\n%{http_code}" -X POST "${FRONTEND_URL}/api/messages" \
  -H "Content-Type: application/json" \
  -H "X-Correlation-ID: ${CORRELATION_ID}" \
  -d '{"recipient":"invalid-email","subject":"","body":"","simulateFailure":false}')
problem_status=$(tail -n 1 <<< "$problem_resp")
problem_body=$(sed '$d' <<< "$problem_resp")
if [[ "$problem_status" != "400" ]]; then
  echo "[e2e] Expected HTTP 400 ProblemDetail, got ${problem_status}: ${problem_body}" >&2
  exit 1
fi
grep -q "urn:postyard:error:validation-failed" <<< "$problem_body"
grep -q '"errors"' <<< "$problem_body"
grep -q "\"correlationId\":\"${CORRELATION_ID}\"" <<< "$problem_body"
echo "[e2e] RFC 9457 ProblemDetail + upstream X-Correlation-ID preservation (${CORRELATION_ID}) verified."

echo "[e2e] Verifying Idempotency-Key deduplication (202 -> 200 X-Idempotency-Replayed)..."
first_code=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "${FRONTEND_URL}/api/messages" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: ${IDEMPOTENCY_KEY}" \
  -d '{"recipient":"e2e@postyard.dev","subject":"Frontend E2E Probe","body":"Verified through Nginx edge proxy","simulateFailure":false}')
if [[ "$first_code" != "202" ]]; then
  echo "[e2e] Expected HTTP 202 on first dispatch, got ${first_code}" >&2
  exit 1
fi

replay_headers=$(curl -sS -D - -o /dev/null -X POST "${FRONTEND_URL}/api/messages" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: ${IDEMPOTENCY_KEY}" \
  -d '{"recipient":"e2e@postyard.dev","subject":"Frontend E2E Probe","body":"Verified through Nginx edge proxy","simulateFailure":false}' | tr -d '\r')
grep -qi "HTTP/1.1 200" <<< "$replay_headers"
grep -qi "X-Idempotency-Replayed: true" <<< "$replay_headers"
echo "[e2e] Idempotency-Key replay protection verified."

echo "[e2e] Verifying Mailpit inbox delivery at ${MAILPIT_URL}..."
wait_for_url "${MAILPIT_URL}/readyz" "mailpit"
elapsed=0
mailpit_total=0
while (( elapsed < TIMEOUT_SECONDS )); do
  mailpit_total=$(
    curl -fsS "${MAILPIT_URL}/api/v1/messages?limit=1" |
      node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.total || 0);"
  )
  if (( mailpit_total >= 1 )); then
    break
  fi
  sleep 2
  elapsed=$((elapsed + 2))
done
if (( mailpit_total < 1 )); then
  echo "[e2e] Expected >= 1 delivered email in Mailpit, got ${mailpit_total}" >&2
  exit 1
fi
echo "[e2e] PASSED: Nginx edge proxy, CSP, SSE, RFC 9457, idempotency, ${active_workers} workers, and Mailpit delivery (${mailpit_total}) verified."
