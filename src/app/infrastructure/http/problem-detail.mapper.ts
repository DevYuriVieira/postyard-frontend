import { HttpErrorResponse } from '@angular/common/http';
import { MessageStatus, ProblemDetailError } from '@domain/models/message.model';

interface RawProblemPayload {
  readonly type?: unknown;
  readonly title?: unknown;
  readonly status?: unknown;
  readonly detail?: unknown;
  readonly instance?: unknown;
  readonly correlationId?: unknown;
  readonly timestamp?: unknown;
  readonly currentStatus?: unknown;
  readonly idempotencyKey?: unknown;
  readonly errors?: unknown;
}

export function toProblemDetailError(error: unknown): ProblemDetailError {
  if (!(error instanceof HttpErrorResponse)) {
    return {
      type: 'urn:postyard:error:client',
      title: 'Unexpected Error',
      status: 0,
      detail: error instanceof Error ? error.message : 'An unexpected client error occurred.',
      instance: null,
      correlationId: null,
      timestamp: new Date().toISOString(),
      currentStatus: null,
      errors: null,
    };
  }

  const headerCorrelationId = error.headers?.get('X-Correlation-ID') ?? null;
  const payload = isRecord(error.error) ? (error.error as RawProblemPayload) : null;

  if (error.status === 0) {
    return {
      type: 'urn:postyard:error:network',
      title: 'Service Unavailable',
      status: 0,
      detail: 'Unable to reach dispatch-api. Verify the backend container or proxy is running.',
      instance: error.url,
      correlationId: headerCorrelationId,
      timestamp: new Date().toISOString(),
      currentStatus: null,
      errors: null,
    };
  }

  return {
    type: readString(payload?.type) ?? `about:blank`,
    title: readString(payload?.title) ?? defaultTitleForStatus(error.status),
    status: typeof payload?.status === 'number' ? payload.status : error.status,
    detail: readString(payload?.detail) ?? defaultDetailForStatus(error.status, error.statusText),
    instance: readString(payload?.instance) ?? error.url,
    correlationId: readString(payload?.correlationId) ?? headerCorrelationId,
    timestamp: readString(payload?.timestamp) ?? new Date().toISOString(),
    currentStatus: readMessageStatus(payload?.currentStatus),
    idempotencyKey: readString(payload?.idempotencyKey),
    errors: readFieldErrors(payload?.errors),
  };
}

function defaultTitleForStatus(status: number): string {
  if (status === 429) {
    return 'Rate Limit Exceeded';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'Gateway Unavailable';
  }
  return `HTTP ${status}`;
}

function defaultDetailForStatus(status: number, statusText: string): string {
  if (status === 429) {
    return 'Too many requests at the Nginx edge proxy. Wait briefly and retry.';
  }
  const normalized = statusText.trim();
  if (normalized.length > 0 && normalized !== 'Unknown Error') {
    return normalized;
  }
  return `Request failed with HTTP status ${status}.`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function readMessageStatus(value: unknown): MessageStatus | null {
  if (
    value === 'QUEUED' ||
    value === 'PROCESSING' ||
    value === 'RETRY_SCHEDULED' ||
    value === 'SENT' ||
    value === 'DEAD_LETTER'
  ) {
    return value;
  }
  return null;
}

function readFieldErrors(value: unknown): Readonly<Record<string, string>> | null {
  if (!isRecord(value)) {
    return null;
  }
  const normalized: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') {
      normalized[key] = entry;
    }
  }
  return Object.keys(normalized).length > 0 ? normalized : null;
}
