import { TestBed } from '@angular/core/testing';
import { DISPATCH_EVENT_TYPES, SseStreamPacket } from '@domain/models/worker.model';
import {
  DispatchSseAdapter,
  EVENT_SOURCE_FACTORY,
  EventSourceLike,
  SSE_RECONNECT_CONFIG,
  computeJitteredBackoffMs,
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
    for (const handler of this.listeners.get(type) ?? []) {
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
            random: () => 1,
          },
        },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('bounds equal-jitter reconnect backoff between ceiling/2 and ceiling capped at maxDelayMs', () => {
    expect(computeJitteredBackoffMs(0, 1000, 15000, () => 0)).toBe(500);
    expect(computeJitteredBackoffMs(0, 1000, 15000, () => 1)).toBe(1000);
    expect(computeJitteredBackoffMs(2, 1000, 15000, () => 0.5)).toBe(3000);
    expect(computeJitteredBackoffMs(10, 1000, 15000, () => 1)).toBe(15000);
    expect(computeJitteredBackoffMs(0, 1000, 15000, () => -5)).toBe(500);
    expect(computeJitteredBackoffMs(0, 1000, 15000, () => 99)).toBe(1000);
  });

  it('streams CONNECTED, HEARTBEAT, and all 6 named dispatch event types', () => {
    const adapter = TestBed.inject(DispatchSseAdapter);
    const received: SseStreamPacket[] = [];

    const subscription = adapter.connect().subscribe((packet) => received.push(packet));
    expect(instances[0].url).toBe('/api/events');

    instances[0].emit('CONNECTED', JSON.stringify({ timestamp: '2026-12-26T17:10:00Z' }));
    instances[0].emit('HEARTBEAT', JSON.stringify({ timestamp: '2026-12-26T17:10:15Z' }));

    for (const eventType of DISPATCH_EVENT_TYPES) {
      instances[0].emit(
        eventType,
        JSON.stringify({
          eventType,
          messageId: `msg-${eventType}`,
          correlationId: 'corr-1',
          status: 'QUEUED',
          workerId: null,
          attemptCount: 0,
          maxAttempts: 3,
          lastError: null,
          timestamp: '2026-12-26T17:10:16Z',
        }),
      );
    }

    expect(received).toHaveLength(2 + DISPATCH_EVENT_TYPES.length);
    subscription.unsubscribe();
    expect(instances[0].closed).toBe(true);
  });

  it('ignores malformed/incomplete dispatch payloads and falls back on invalid timestamps', () => {
    const adapter = TestBed.inject(DispatchSseAdapter);
    const received: SseStreamPacket[] = [];

    const subscription = adapter.connect().subscribe((packet) => received.push(packet));

    instances[0].emit('CONNECTED', '{invalid-json');
    instances[0].emit('HEARTBEAT', JSON.stringify({ timestamp: '' }));
    instances[0].emit('MESSAGE_SENT', '{malformed');
    instances[0].emit('MESSAGE_SENT', JSON.stringify({ messageId: 'missing-status' }));

    expect(received).toHaveLength(2);
    expect(received[0].kind).toBe('CONNECTED');
    expect(received[1].kind).toBe('HEARTBEAT');
    subscription.unsubscribe();
  });

  it('reconnects with exponential backoff, resets attempt after CONNECTED, and cancels on unsubscribe', () => {
    const adapter = TestBed.inject(DispatchSseAdapter);
    const states: string[] = [];

    const subscription = adapter.connect().subscribe((packet) => {
      if (packet.kind === 'STATE_CHANGE') {
        states.push(packet.state);
      }
    });

    instances[0].triggerError();
    instances[0].triggerError();
    expect(states).toEqual(['RECONNECTING']);

    vi.advanceTimersByTime(199);
    expect(instances).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(instances).toHaveLength(2);

    instances[1].emit('CONNECTED', JSON.stringify({ timestamp: '2026-12-26T17:11:00Z' }));
    instances[1].triggerError();

    // Reset backoff means next attempt waits 200ms (attempt 0), not 400ms.
    vi.advanceTimersByTime(200);
    expect(instances).toHaveLength(3);

    instances[2].triggerError();
    subscription.unsubscribe();
    vi.advanceTimersByTime(2000);
    expect(instances).toHaveLength(3);
    expect(instances[2].closed).toBe(true);
  });
});
