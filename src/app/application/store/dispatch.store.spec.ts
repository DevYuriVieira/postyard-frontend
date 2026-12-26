import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import {
  Message,
  MessageDetail,
  MessagePage,
  ProblemDetailError,
} from '@domain/models/message.model';
import { ClusterState, SseStreamPacket } from '@domain/models/worker.model';
import { DispatchGatewayPort, DispatchStreamPort } from '../ports/dispatch-gateway.port';
import { DispatchStore } from './dispatch.store';

function buildMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'msg-1',
    correlationId: 'corr-100',
    idempotencyKey: null,
    recipient: 'ops@postyard.dev',
    subject: 'Cluster Alert',
    body: 'Delivery test payload',
    simulateFailure: false,
    status: 'QUEUED',
    attemptCount: 0,
    maxAttempts: 3,
    workerId: null,
    lastError: null,
    nextRetryAt: null,
    createdAt: '2026-12-26T17:00:00Z',
    updatedAt: '2026-12-26T17:00:00Z',
    sentAt: null,
    ...overrides,
  };
}

const SAMPLE_CLUSTER: ClusterState = {
  workers: [
    {
      hostname: 'delivery-worker-1',
      startedAt: '2026-12-26T16:50:00Z',
      lastBeatAt: '2026-12-26T17:00:05Z',
      processedCount: 14,
    },
  ],
  metrics: {
    queuedCount: 2,
    processingCount: 1,
    retryScheduledCount: 1,
    sentCount: 10,
    deadLetterCount: 1,
    jobsStreamLength: 2,
    retryQueueSize: 1,
    dlqStreamLength: 1,
  },
};

describe('DispatchStore', () => {
  let stream$: Subject<SseStreamPacket>;
  let gatewayMock: {
    listMessages: ReturnType<typeof vi.fn>;
    getMessageDetail: ReturnType<typeof vi.fn>;
    dispatchMessage: ReturnType<typeof vi.fn>;
    dispatchBatch: ReturnType<typeof vi.fn>;
    replayMessage: ReturnType<typeof vi.fn>;
    getClusterState: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    stream$ = new Subject<SseStreamPacket>();
    const initialPage: MessagePage = {
      items: [buildMessage()],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    };

    gatewayMock = {
      listMessages: vi.fn(() => of(initialPage)),
      getMessageDetail: vi.fn((id: string) =>
        of<MessageDetail>({
          message: buildMessage({ id }),
          attempts: [],
        }),
      ),
      dispatchMessage: vi.fn(() =>
        of({
          message: buildMessage({ id: 'msg-2', correlationId: 'corr-200' }),
          deduplicated: false,
        }),
      ),
      dispatchBatch: vi.fn(() =>
        of({
          correlationId: 'corr-batch',
          count: 30,
          items: [buildMessage({ id: 'msg-batch-1' })],
        }),
      ),
      replayMessage: vi.fn(() =>
        of(buildMessage({ id: 'msg-dlq', status: 'QUEUED', correlationId: 'corr-replay' })),
      ),
      getClusterState: vi.fn(() => of(SAMPLE_CLUSTER)),
    };

    TestBed.configureTestingModule({
      providers: [
        DispatchStore,
        { provide: DispatchGatewayPort, useValue: gatewayMock },
        {
          provide: DispatchStreamPort,
          useValue: { connect: () => stream$.asObservable() },
        },
      ],
    });
  });

  it('hydrates messages, workers, metrics, and SSE connection state on initialize', () => {
    const store = TestBed.inject(DispatchStore);
    store.initialize(0);

    expect(store.messages()).toHaveLength(1);
    expect(store.activeWorkerCount()).toBe(1);
    expect(store.pendingCount()).toBe(3);
    expect(store.hasDeadLetters()).toBe(true);
    expect(store.connectionState()).toBe('CONNECTING');

    stream$.next({ kind: 'CONNECTED', timestamp: '2026-12-26T17:01:00Z' });
    expect(store.isConnected()).toBe(true);
    expect(store.lastHeartbeatAt()).toBe('2026-12-26T17:01:00Z');
  });

  it('applies SSE status transitions monotonically and ignores stale regression after SENT', () => {
    const store = TestBed.inject(DispatchStore);
    store.initialize(0);

    stream$.next({
      kind: 'DISPATCH_EVENT',
      event: {
        eventType: 'MESSAGE_SENT',
        messageId: 'msg-1',
        correlationId: 'corr-100',
        status: 'SENT',
        workerId: 'delivery-worker-1',
        attemptCount: 1,
        maxAttempts: 3,
        lastError: null,
        timestamp: '2026-12-26T17:01:10Z',
      },
    });

    expect(store.messages()[0].status).toBe('SENT');
    expect(store.messages()[0].workerId).toBe('delivery-worker-1');

    stream$.next({
      kind: 'DISPATCH_EVENT',
      event: {
        eventType: 'MESSAGE_PROCESSING',
        messageId: 'msg-1',
        correlationId: 'corr-100',
        status: 'PROCESSING',
        workerId: 'delivery-worker-2',
        attemptCount: 1,
        maxAttempts: 3,
        lastError: null,
        timestamp: '2026-12-26T17:01:11Z',
      },
    });

    expect(store.messages()[0].status).toBe('SENT');
    expect(store.messages()[0].workerId).toBe('delivery-worker-1');
  });

  it('records deduplicated feedback when Idempotency-Key matches an existing message', () => {
    gatewayMock.dispatchMessage.mockReturnValueOnce(
      of({
        message: buildMessage({ id: 'msg-1', correlationId: 'corr-dedupe' }),
        deduplicated: true,
      }),
    );

    const store = TestBed.inject(DispatchStore);
    store.dispatchMessage({
      recipient: 'ops@postyard.dev',
      subject: 'Cluster Alert',
      body: 'Body',
      simulateFailure: false,
      idempotencyKey: 'idem-001',
    });

    expect(store.lastFeedback()?.kind).toBe('info');
    expect(store.lastFeedback()?.correlationId).toBe('corr-dedupe');
  });

  it('surfaces RFC 9457 ProblemDetail errors when DLQ replay fails with 409 Conflict', () => {
    const problem: ProblemDetailError = {
      type: 'urn:postyard:error:invalid-replay-state',
      title: 'Invalid Replay State',
      status: 409,
      detail: 'Only DEAD_LETTER messages can be replayed.',
      instance: '/api/messages/msg-1/replay',
      correlationId: 'corr-err-409',
      timestamp: '2026-12-26T17:02:00Z',
      currentStatus: 'SENT',
      errors: null,
    };
    gatewayMock.replayMessage.mockReturnValueOnce(throwError(() => problem));

    const store = TestBed.inject(DispatchStore);
    store.replayDeadLetter('msg-1');

    expect(store.lastFeedback()?.kind).toBe('error');
    expect(store.lastFeedback()?.message).toBe('Only DEAD_LETTER messages can be replayed.');
    expect(store.lastFeedback()?.correlationId).toBe('corr-err-409');
    expect(store.lastFeedback()?.problem?.status).toBe(409);
  });

  it('updates status filter and reloads page 0', () => {
    const store = TestBed.inject(DispatchStore);
    store.setStatusFilter('DEAD_LETTER');

    expect(store.statusFilter()).toBe('DEAD_LETTER');
    expect(gatewayMock.listMessages).toHaveBeenCalledWith({
      status: 'DEAD_LETTER',
      page: 0,
      size: 20,
    });
  });
});
