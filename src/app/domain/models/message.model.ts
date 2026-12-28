export type MessageStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'RETRY_SCHEDULED'
  | 'SENT'
  | 'DEAD_LETTER';

export const MESSAGE_STATUSES: readonly MessageStatus[] = [
  'QUEUED',
  'PROCESSING',
  'RETRY_SCHEDULED',
  'SENT',
  'DEAD_LETTER',
] as const;

export type AttemptOutcome = 'SENT' | 'FAILED';

export interface Message {
  readonly id: string;
  readonly correlationId: string;
  readonly idempotencyKey: string | null;
  readonly recipient: string;
  readonly subject: string;
  readonly body: string;
  readonly simulateFailure: boolean;
  readonly status: MessageStatus;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly workerId: string | null;
  readonly lastError: string | null;
  readonly nextRetryAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly sentAt: string | null;
}

export interface DeliveryAttempt {
  readonly id: string;
  readonly attemptNumber: number;
  readonly workerId: string;
  readonly correlationId: string;
  readonly outcome: AttemptOutcome;
  readonly errorMessage: string | null;
  readonly durationMs: number;
  readonly createdAt: string;
}

export interface MessageDetail {
  readonly message: Message;
  readonly attempts: readonly DeliveryAttempt[];
}

export interface MessagePage {
  readonly items: readonly Message[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

export interface DispatchMessagePayload {
  readonly recipient: string;
  readonly subject: string;
  readonly body: string;
  readonly simulateFailure: boolean;
  readonly idempotencyKey?: string | null;
}

export interface DispatchMessageResult {
  readonly message: Message;
  readonly deduplicated: boolean;
}

export interface BatchPayload {
  readonly recipient: string;
  readonly subject: string;
  readonly body: string;
  readonly count: number;
  readonly simulateFailure: boolean;
}

export interface BatchDispatchResult {
  readonly correlationId: string;
  readonly count: number;
  readonly items: readonly Message[];
}

export interface ProblemDetailError {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string | null;
  readonly correlationId: string | null;
  readonly timestamp: string | null;
  readonly currentStatus: MessageStatus | null;
  readonly idempotencyKey?: string | null;
  readonly errors: Readonly<Record<string, string>> | null;
}

export function isTerminalStatus(status: MessageStatus): boolean {
  return status === 'SENT';
}

export function canTransitionMonotonically(
  current: MessageStatus,
  next: MessageStatus,
  currentAttempts: number,
  nextAttempts: number,
): boolean {
  // Mirrors dispatch-api invariant: terminal SENT cannot regress on out-of-order SSE delivery.
  if (isTerminalStatus(current)) {
    return false;
  }
  if (current === 'DEAD_LETTER' && next === 'QUEUED') {
    return true;
  }
  if (nextAttempts < currentAttempts) {
    return false;
  }
  return true;
}
