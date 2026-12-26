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

  afterEach(() => {
    vi.useRealTimers();
  });

  it('hydrates messages, workers, metrics, and SSE CONNECTED/HEARTBEAT state on initialize', () => {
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

    stream$.next({ kind: 'STATE_CHANGE', state: 'RECONNECTING' });
    expect(store.connectionState()).toBe('RECONNECTING');

    stream$.next({ kind: 'HEARTBEAT', timestamp: '2026-12-26T17:01:15Z' });
    expect(store.isConnected()).toBe(true);
    expect(store.lastHeartbeatAt()).toBe('2026-12-26T17:01:15Z');
  });

  it('cancels superseded listMessages calls via switchMap when switching status filters rapidly', () => {
    const first$ = new Subject<MessagePage>();
    const second$ = new Subject<MessagePage>();
    gatewayMock.listMessages.mockReturnValueOnce(first$).mockReturnValueOnce(second$);

    const store = TestBed.inject(DispatchStore);
    store.setStatusFilter('SENT');
    store.setStatusFilter('DEAD_LETTER');

    second$.next({
      items: [buildMessage({ id: 'msg-dlq', status: 'DEAD_LETTER' })],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });
    second$.complete();

    // Late arrival from cancelled first request must not overwrite current DEAD_LETTER ledger.
    first$.next({
      items: [buildMessage({ id: 'msg-stale-sent', status: 'SENT' })],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });

    expect(store.statusFilter()).toBe('DEAD_LETTER');
    expect(store.messages().map((m) => m.id)).toEqual(['msg-dlq']);
  });

  it('cancels superseded getMessageDetail calls via switchMap and clears selection on demand', () => {
    const detailA$ = new Subject<MessageDetail>();
    const detailB$ = new Subject<MessageDetail>();
    gatewayMock.getMessageDetail.mockReturnValueOnce(detailA$).mockReturnValueOnce(detailB$);

    const store = TestBed.inject(DispatchStore);
    store.loadMessageDetail('msg-a');
    store.loadMessageDetail('msg-b');

    detailB$.next({ message: buildMessage({ id: 'msg-b' }), attempts: [] });
    detailB$.complete();
    detailA$.next({ message: buildMessage({ id: 'msg-a' }), attempts: [] });

    expect(store.selectedMessageDetail()?.message.id).toBe('msg-b');
    store.clearSelectedDetail();
    expect(store.selectedMessageDetail()).toBeNull();
  });

  it('applies SSE status transitions monotonically, reloads open detail, and rejects regression after SENT', () => {
    const store = TestBed.inject(DispatchStore);
    store.initialize(0);
    store.loadMessageDetail('msg-1');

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
    expect(gatewayMock.getMessageDetail).toHaveBeenCalledTimes(2);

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

  it('coalesces unseen SSE MESSAGE_QUEUED events into a single debounced list and cluster reload', () => {
    vi.useFakeTimers();
    const store = TestBed.inject(DispatchStore);
    store.initialize(0);
    gatewayMock.listMessages.mockClear();
    gatewayMock.getClusterState.mockClear();

    for (let i = 0; i < 5; i += 1) {
      stream$.next({
        kind: 'DISPATCH_EVENT',
        event: {
          eventType: 'MESSAGE_QUEUED',
          messageId: `unseen-${i}`,
          correlationId: 'corr-ext',
          status: 'QUEUED',
          workerId: null,
          attemptCount: 0,
          maxAttempts: 3,
          lastError: null,
          timestamp: '2026-12-26T17:01:12Z',
        },
      });
    }

    vi.advanceTimersByTime(149);
    expect(gatewayMock.listMessages).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(gatewayMock.listMessages).toHaveBeenCalledTimes(1);
    expect(gatewayMock.getClusterState).toHaveBeenCalledTimes(1);
  });

  it('increments totalElements on new dispatch and preserves count on Idempotency-Key deduplication', () => {
    const store = TestBed.inject(DispatchStore);
    store.initialize(0);
    expect(store.totalElements()).toBe(1);

    store.dispatchMessage({
      recipient: 'ops@postyard.dev',
      subject: 'Fresh',
      body: 'Body',
      simulateFailure: false,
    });
    expect(store.totalElements()).toBe(2);
    expect(store.lastFeedback()?.kind).toBe('success');

    gatewayMock.dispatchMessage.mockReturnValueOnce(
      of({
        message: buildMessage({ id: 'msg-2', correlationId: 'corr-dedupe' }),
        deduplicated: true,
      }),
    );

    store.dispatchMessage({
      recipient: 'ops@postyard.dev',
      subject: 'Fresh',
      body: 'Body',
      simulateFailure: false,
      idempotencyKey: 'idem-001',
    });

    expect(store.totalElements()).toBe(2);
    expect(store.lastFeedback()?.kind).toBe('info');
    expect(store.lastFeedback()?.correlationId).toBe('corr-dedupe');
  });

  it('dispatches 30-email batch, resets to page 0, and sets correlationId feedback', () => {
    const store = TestBed.inject(DispatchStore);
    store.loadPage(2);
    store.dispatchBatch({
      recipient: 'ops@postyard.dev',
      subject: 'Batch',
      body: 'Payload',
      count: 30,
      simulateFailure: false,
    });

    expect(store.page()).toBe(0);
    expect(store.lastFeedback()?.kind).toBe('success');
    expect(store.lastFeedback()?.message).toContain('30 emails');
    expect(store.lastFeedback()?.correlationId).toBe('corr-batch');
  });

  it('replays dead-letter message successfully and surfaces RFC 9457 409 error on invalid state', () => {
    const store = TestBed.inject(DispatchStore);
    store.loadMessageDetail('msg-dlq');
    store.replayDeadLetter('msg-dlq');
    expect(store.lastFeedback()?.kind).toBe('success');
    expect(store.lastFeedback()?.correlationId).toBe('corr-replay');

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

    store.replayDeadLetter('msg-1');
    expect(store.lastFeedback()?.kind).toBe('error');
    expect(store.lastFeedback()?.problem?.status).toBe(409);

    store.dismissFeedback();
    expect(store.lastFeedback()).toBeNull();
  });

  it('isolates background poll failures in isClusterDegraded without clobbering feedback and auto-recovers', () => {
    vi.useFakeTimers();
    const store = TestBed.inject(DispatchStore);
    store.initialize(1000);
    store.dispatchMessage({
      recipient: 'ops@postyard.dev',
      subject: 'Keep Banner',
      body: 'Body',
      simulateFailure: false,
    });
    expect(store.lastFeedback()?.kind).toBe('success');

    const networkProblem: ProblemDetailError = {
      type: 'urn:postyard:error:network',
      title: 'Service Unavailable',
      status: 0,
      detail: 'Unable to reach dispatch-api.',
      instance: '/api/workers',
      correlationId: null,
      timestamp: '2026-12-26T17:03:00Z',
      currentStatus: null,
      errors: null,
    };
    gatewayMock.getClusterState.mockReturnValueOnce(throwError(() => networkProblem));

    vi.advanceTimersByTime(1000);
    expect(store.isClusterDegraded()).toBe(true);
    expect(store.lastFeedback()?.kind).toBe('success');

    // Explicit refresh surfaces network error, and next successful cluster poll auto-clears it.
    gatewayMock.getClusterState.mockReturnValueOnce(throwError(() => networkProblem));
    store.refreshClusterState(false);
    expect(store.lastFeedback()?.kind).toBe('error');

    gatewayMock.getClusterState.mockReturnValueOnce(of(SAMPLE_CLUSTER));
    vi.advanceTimersByTime(1000);
    expect(store.isClusterDegraded()).toBe(false);
    expect(store.lastFeedback()).toBeNull();
  });

  it('clamps negative pages to 0 and tears down stream state on disconnect', () => {
    const store = TestBed.inject(DispatchStore);
    store.initialize(0);
    store.loadPage(-5);
    expect(store.page()).toBe(0);

    store.disconnect();
    expect(store.connectionState()).toBe('DISCONNECTED');
  });
});
