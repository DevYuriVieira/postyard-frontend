import { TestBed } from '@angular/core/testing';
import { SseStreamPacket } from '@domain/models/worker.model';
import {
  DispatchSseAdapter,
  EVENT_SOURCE_FACTORY,
  EventSourceLike,
  SSE_RECONNECT_CONFIG,
} from './dispatch-sse.adapter';

class FakeEventSource implements EventSourceLike {
  readyState = 1;
  closed = false;
  onerror: ((event: Event) => void) | null = null;
  private readonly listeners = new Map<string, Array<(event: MessageEvent<string>) => void>>();

  constructor(readonly url: string) {}

  addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void {
    const existing = this.listeners.get(type) ?? [];
    existing.push(listener);
    this.listeners.set(type, existing);
  }

  emit(type: string, data: string): void {
    const handlers = this.listeners.get(type) ?? [];
    for (const handler of handlers) {
      handler({ data } as MessageEvent<string>);
    }
  }

  triggerError(): void {
    this.onerror?.(new Event('error'));
  }

  close(): void {
    this.closed = true;
    this.readyState = 2;
  }
}

describe('DispatchSseAdapter', () => {
  let instances: FakeEventSource[];

  beforeEach(() => {
    vi.useFakeTimers();
    instances = [];

    TestBed.configureTestingModule({
      providers: [
        DispatchSseAdapter,
        {
          provide: EVENT_SOURCE_FACTORY,
          useValue: (url: string) => {
            const source = new FakeEventSource(url);
            instances.push(source);
            return source;
          },
        },
        {
          provide: SSE_RECONNECT_CONFIG,
          useValue: {
            endpoint: '/api/events',
            baseDelayMs: 200,
            maxDelayMs: 1000,
          },
        },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('streams CONNECTED, HEARTBEAT, and named dispatch events and ignores malformed payloads', () => {
    const adapter = TestBed.inject(DispatchSseAdapter);
    const received: SseStreamPacket[] = [];

    const subscription = adapter.connect().subscribe((packet) => received.push(packet));

    expect(instances).toHaveLength(1);
    expect(instances[0].url).toBe('/api/events');

    instances[0].emit('CONNECTED', JSON.stringify({ timestamp: '2026-12-26T17:10:00Z' }));
    instances[0].emit('HEARTBEAT', JSON.stringify({ timestamp: '2026-12-26T17:10:15Z' }));
    instances[0].emit('MESSAGE_SENT', '{malformed-json');
    instances[0].emit(
      'MESSAGE_SENT',
      JSON.stringify({
        eventType: 'MESSAGE_SENT',
        messageId: 'msg-42',
        correlationId: 'corr-42',
        status: 'SENT',
        workerId: 'delivery-worker-2',
        attemptCount: 1,
        maxAttempts: 3,
        lastError: null,
        timestamp: '2026-12-26T17:10:16Z',
      }),
    );

    expect(received).toHaveLength(3);
    expect(received[0]).toEqual({ kind: 'CONNECTED', timestamp: '2026-12-26T17:10:00Z' });
    expect(received[1]).toEqual({ kind: 'HEARTBEAT', timestamp: '2026-12-26T17:10:15Z' });
    expect(received[2].kind).toBe('DISPATCH_EVENT');

    subscription.unsubscribe();
    expect(instances[0].closed).toBe(true);
  });

  it('reconnects with exponential backoff after stream errors and cancels timer on unsubscribe', () => {
    const adapter = TestBed.inject(DispatchSseAdapter);
    const states: string[] = [];

    const subscription = adapter.connect().subscribe((packet) => {
      if (packet.kind === 'STATE_CHANGE') {
        states.push(packet.state);
      }
    });

    instances[0].triggerError();
    expect(instances[0].closed).toBe(true);
    expect(states).toEqual(['RECONNECTING']);

    vi.advanceTimersByTime(199);
    expect(instances).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(instances).toHaveLength(2);

    instances[1].triggerError();
    subscription.unsubscribe();

    vi.advanceTimersByTime(2000);
    expect(instances).toHaveLength(2);
    expect(instances[1].closed).toBe(true);
  });
});
