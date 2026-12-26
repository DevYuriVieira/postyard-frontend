import { MessageStatus } from './message.model';

export interface ActiveWorker {
  readonly hostname: string;
  readonly startedAt: string;
  readonly lastBeatAt: string;
  readonly processedCount: number;
}

export interface QueueMetrics {
  readonly queuedCount: number;
  readonly processingCount: number;
  readonly retryScheduledCount: number;
  readonly sentCount: number;
  readonly deadLetterCount: number;
  readonly jobsStreamLength: number;
  readonly retryQueueSize: number;
  readonly dlqStreamLength: number;
}

export const EMPTY_QUEUE_METRICS: QueueMetrics = {
  queuedCount: 0,
  processingCount: 0,
  retryScheduledCount: 0,
  sentCount: 0,
  deadLetterCount: 0,
  jobsStreamLength: 0,
  retryQueueSize: 0,
  dlqStreamLength: 0,
};

export interface ClusterState {
  readonly workers: readonly ActiveWorker[];
  readonly metrics: QueueMetrics;
}

export type DispatchEventType =
  | 'MESSAGE_QUEUED'
  | 'MESSAGE_PROCESSING'
  | 'MESSAGE_RETRY_SCHEDULED'
  | 'MESSAGE_SENT'
  | 'MESSAGE_DEAD_LETTER'
  | 'MESSAGE_REPLAYED';

export const DISPATCH_EVENT_TYPES: readonly DispatchEventType[] = [
  'MESSAGE_QUEUED',
  'MESSAGE_PROCESSING',
  'MESSAGE_RETRY_SCHEDULED',
  'MESSAGE_SENT',
  'MESSAGE_DEAD_LETTER',
  'MESSAGE_REPLAYED',
] as const;

export interface DispatchEvent {
  readonly eventType: DispatchEventType;
  readonly messageId: string;
  readonly correlationId: string;
  readonly status: MessageStatus;
  readonly workerId: string | null;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly lastError: string | null;
  readonly timestamp: string;
}

export type SseConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING';

export type SseStreamPacket =
  | { readonly kind: 'CONNECTED'; readonly timestamp: string }
  | { readonly kind: 'HEARTBEAT'; readonly timestamp: string }
  | { readonly kind: 'DISPATCH_EVENT'; readonly event: DispatchEvent }
  | { readonly kind: 'STATE_CHANGE'; readonly state: SseConnectionState };
