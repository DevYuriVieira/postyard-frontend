import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DispatchStreamPort } from '@application/ports/dispatch-gateway.port';
import {
  DISPATCH_EVENT_TYPES,
  DispatchEvent,
  SseStreamPacket,
} from '@domain/models/worker.model';

export interface EventSourceLike {
  readonly readyState: number;
  onerror: ((event: Event) => void) | null;
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void;
  close(): void;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export const EVENT_SOURCE_FACTORY = new InjectionToken<EventSourceFactory>('EVENT_SOURCE_FACTORY', {
  providedIn: 'root',
  factory: () => (url: string) => new EventSource(url),
});

export interface SseReconnectConfig {
  readonly endpoint: string;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly random?: () => number;
}

export const SSE_RECONNECT_CONFIG = new InjectionToken<SseReconnectConfig>('SSE_RECONNECT_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    endpoint: '/api/events',
    baseDelayMs: 1000,
    maxDelayMs: 15000,
  }),
});

export function computeJitteredBackoffMs(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  randomFn: () => number = Math.random,
): number {
  const ceiling = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
  const half = ceiling / 2;
  const clampedRandom = Math.min(1, Math.max(0, randomFn()));
  // Equal jitter bounds reconnects in [ceiling/2, ceiling] to avoid synchronized reconnect storms.
  return Math.round(half + clampedRandom * half);
}

@Injectable({ providedIn: 'root' })
export class DispatchSseAdapter extends DispatchStreamPort {
  private readonly createEventSource = inject(EVENT_SOURCE_FACTORY);
  private readonly config = inject(SSE_RECONNECT_CONFIG);

  override connect(): Observable<SseStreamPacket> {
    return new Observable<SseStreamPacket>((subscriber) => {
      let source: EventSourceLike | null = null;
      let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
      let reconnectAttempt = 0;
      let closedBySubscriber = false;

      const clearTimer = (): void => {
        if (reconnectTimer !== null) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
      };

      const closeSource = (): void => {
        if (source !== null) {
          source.onerror = null;
          source.close();
          source = null;
        }
      };

      const scheduleReconnect = (): void => {
        if (closedBySubscriber || reconnectTimer !== null) {
          return;
        }
        closeSource();
        subscriber.next({ kind: 'STATE_CHANGE', state: 'RECONNECTING' });

        const delayMs = computeJitteredBackoffMs(
          reconnectAttempt,
          this.config.baseDelayMs,
          this.config.maxDelayMs,
          this.config.random,
        );
        reconnectAttempt += 1;

        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          if (!closedBySubscriber) {
            openStream();
          }
        }, delayMs);
      };

      const openStream = (): void => {
        if (closedBySubscriber) {
          return;
        }

        const current = this.createEventSource(this.config.endpoint);
        source = current;

        current.addEventListener('CONNECTED', (event) => {
          reconnectAttempt = 0;
          const timestamp = parseTimestamp(event.data);
          subscriber.next({ kind: 'CONNECTED', timestamp });
        });

        current.addEventListener('HEARTBEAT', (event) => {
          reconnectAttempt = 0;
          const timestamp = parseTimestamp(event.data);
          subscriber.next({ kind: 'HEARTBEAT', timestamp });
        });

        // dispatch-api emits named SSE events, which do not trigger default onmessage.
        for (const eventType of DISPATCH_EVENT_TYPES) {
          current.addEventListener(eventType, (event) => {
            const parsed = parseDispatchEvent(event.data);
            if (parsed) {
              subscriber.next({ kind: 'DISPATCH_EVENT', event: parsed });
            }
          });
        }

        current.onerror = () => {
          scheduleReconnect();
        };
      };

      openStream();

      return () => {
        closedBySubscriber = true;
        clearTimer();
        closeSource();
      };
    });
  }
}

function parseTimestamp(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { timestamp?: unknown };
    if (typeof parsed.timestamp === 'string' && parsed.timestamp.length > 0) {
      return parsed.timestamp;
    }
  } catch {
    return new Date().toISOString();
  }
  return new Date().toISOString();
}

function parseDispatchEvent(raw: string): DispatchEvent | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DispatchEvent>;
    if (!parsed || typeof parsed.messageId !== 'string' || typeof parsed.status !== 'string') {
      return null;
    }
    return parsed as DispatchEvent;
  } catch {
    return null;
  }
}
