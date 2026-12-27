import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DispatchGatewayPort, DispatchStreamPort } from '@application/ports/dispatch-gateway.port';
import { Message, ProblemDetailError } from '@domain/models/message.model';
import { ClusterState, SseStreamPacket } from '@domain/models/worker.model';
import { ConsolePage } from './console-page';

const SAMPLE_MESSAGE: Message = {
  id: 'msg-console-1',
  correlationId: 'corr-console-99',
  idempotencyKey: null,
  recipient: 'sre@postyard.dev',
  subject: 'Console Integration Check',
  body: 'Payload',
  simulateFailure: false,
  status: 'SENT',
  attemptCount: 1,
  maxAttempts: 3,
  workerId: 'delivery-worker-1',
  lastError: null,
  nextRetryAt: null,
  createdAt: '2026-12-26T17:00:00Z',
  updatedAt: '2026-12-26T17:00:02Z',
  sentAt: '2026-12-26T17:00:02Z',
};

const SAMPLE_CLUSTER: ClusterState = {
  workers: [
    {
      hostname: 'delivery-worker-1',
      startedAt: '2026-12-26T16:50:00Z',
      lastBeatAt: new Date().toISOString(),
      processedCount: 12,
    },
  ],
  metrics: {
    queuedCount: 0,
    processingCount: 0,
    retryScheduledCount: 0,
    sentCount: 12,
    deadLetterCount: 0,
    jobsStreamLength: 0,
    retryQueueSize: 0,
    dlqStreamLength: 0,
  },
};

describe('ConsolePage', () => {
  let stream$: Subject<SseStreamPacket>;
  let replayMock: ReturnType<typeof vi.fn>;
  let clusterMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    stream$ = new Subject<SseStreamPacket>();
    replayMock = vi.fn();
    clusterMock = vi.fn(() => of(SAMPLE_CLUSTER));

    await TestBed.configureTestingModule({
      imports: [ConsolePage],
      providers: [
        {
          provide: DispatchGatewayPort,
          useValue: {
            listMessages: () =>
              of({
                items: [SAMPLE_MESSAGE],
                page: 0,
                size: 20,
                totalElements: 1,
                totalPages: 1,
              }),
            getMessageDetail: () => of({ message: SAMPLE_MESSAGE, attempts: [] }),
            dispatchMessage: () => of({ message: SAMPLE_MESSAGE, deduplicated: false }),
            dispatchBatch: () =>
              of({ correlationId: 'corr-batch', count: 30, items: [SAMPLE_MESSAGE] }),
            replayMessage: replayMock,
            getClusterState: clusterMock,
          },
        },
        {
          provide: DispatchStreamPort,
          useValue: { connect: () => stream$.asObservable() },
        },
      ],
    }).compileComponents();
  });

  it('hydrates KPIs, scaled workers, SSE badge, and disconnects cleanly on destroy', () => {
    const fixture = TestBed.createComponent(ConsolePage);
    fixture.detectChanges();

    stream$.next({ kind: 'CONNECTED', timestamp: '2026-12-26T17:00:10Z' });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('SSE Stream: CONNECTED');
    expect(element.textContent).toContain('delivery-worker-1');
    expect(element.textContent).toContain('sre@postyard.dev');
    expect(element.textContent).toContain('Open Mailpit Inbox');

    fixture.destroy();
    expect(fixture.componentInstance.store.connectionState()).toBe('DISCONNECTED');
  });

  it('renders RFC 9457 error banner with role=alert, aria-live=assertive, and dismiss button', () => {
    const problem: ProblemDetailError = {
      type: 'urn:postyard:error:validation-failed',
      title: 'Validation Failed',
      status: 400,
      detail: 'One or more request fields failed validation.',
      instance: '/api/messages',
      correlationId: 'corr-err-rfc9457',
      timestamp: '2026-12-26T17:01:00Z',
      currentStatus: null,
      errors: { recipient: 'recipient must be a valid email address' },
    };
    replayMock.mockReturnValueOnce(throwError(() => problem));

    const fixture = TestBed.createComponent(ConsolePage);
    fixture.detectChanges();

    fixture.componentInstance.store.replayDeadLetter('msg-console-1');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const banner = element.querySelector('.feedback-banner');
    expect(banner?.getAttribute('role')).toBe('alert');
    expect(banner?.getAttribute('aria-live')).toBe('assertive');
    expect(element.textContent).toContain('400 Validation Failed:');
    expect(element.textContent).toContain('corr-err-rfc9457');
    expect(element.textContent).toContain('recipient must be a valid email address');

    element.querySelector<HTMLButtonElement>('.btn-dismiss')?.click();
    fixture.detectChanges();
    expect(element.querySelector('.feedback-banner')).toBeNull();
  });

  it('renders success feedback with role=status and aria-live=polite', () => {
    const fixture = TestBed.createComponent(ConsolePage);
    fixture.detectChanges();

    fixture.componentInstance.store.dispatchMessage({
      recipient: 'sre@postyard.dev',
      subject: 'Hello',
      body: 'Body',
      simulateFailure: false,
    });
    fixture.detectChanges();

    const banner = (fixture.nativeElement as HTMLElement).querySelector('.feedback-banner');
    expect(banner?.getAttribute('role')).toBe('status');
    expect(banner?.getAttribute('aria-live')).toBe('polite');
  });

  it('renders degraded telemetry badge when cluster polling fails', () => {
    clusterMock.mockReturnValueOnce(throwError(() => new Error('Cluster timeout')));

    const fixture = TestBed.createComponent(ConsolePage);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Cluster telemetry degraded',
    );
  });
});
