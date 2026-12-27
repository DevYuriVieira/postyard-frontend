import { TestBed } from '@angular/core/testing';
import { Message, MessageDetail } from '@domain/models/message.model';
import { AttemptAuditDrawerComponent } from './attempt-audit-drawer';

const SAMPLE_MESSAGE: Message = {
  id: 'msg-audit-1',
  correlationId: 'corr-audit-1234567890',
  idempotencyKey: 'idem-audit-1',
  recipient: 'audit@postyard.dev',
  subject: 'Audit Test',
  body: 'Payload',
  simulateFailure: true,
  status: 'DEAD_LETTER',
  attemptCount: 2,
  maxAttempts: 3,
  workerId: 'delivery-worker-1',
  lastError: 'SMTP 421 timeout',
  nextRetryAt: null,
  createdAt: '2026-12-26T17:00:00Z',
  updatedAt: '2026-12-26T17:01:00Z',
  sentAt: null,
};

describe('AttemptAuditDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AttemptAuditDrawerComponent],
    }).compileComponents();
  });

  it('renders message metadata, lastError, and per-attempt outcomes', () => {
    const fixture = TestBed.createComponent(AttemptAuditDrawerComponent);
    const detail: MessageDetail = {
      message: SAMPLE_MESSAGE,
      attempts: [
        {
          id: 'a-1',
          attemptNumber: 1,
          workerId: 'delivery-worker-1',
          correlationId: 'corr-audit-1234567890',
          outcome: 'FAILED',
          errorMessage: 'SMTP 421 timeout',
          durationMs: 18,
          createdAt: '2026-12-26T17:00:01Z',
        },
        {
          id: 'a-2',
          attemptNumber: 2,
          workerId: 'delivery-worker-2',
          correlationId: 'short',
          outcome: 'SENT',
          errorMessage: null,
          durationMs: 9,
          createdAt: 'invalid-date',
        },
      ],
    };

    fixture.componentRef.setInput('message', SAMPLE_MESSAGE);
    fixture.componentRef.setInput('detail', detail);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('idem-audit-1');
    expect(element.textContent).toContain('Last error: SMTP 421 timeout');
    expect(element.textContent).toContain('#1');
    expect(element.textContent).toContain('18 ms');
    expect(element.textContent).toContain('#2');
    expect(element.textContent).toContain('short');
    expect(element.textContent).toContain('--:--:--');
  });

  it('shows loading state while delivery attempts are being fetched', () => {
    const fixture = TestBed.createComponent(AttemptAuditDrawerComponent);
    fixture.componentRef.setInput('message', SAMPLE_MESSAGE);
    fixture.componentRef.setInput('isLoading', true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Loading delivery attempts...',
    );
  });

  it('shows waiting empty state when no attempts have been recorded yet', () => {
    const fixture = TestBed.createComponent(AttemptAuditDrawerComponent);
    fixture.componentRef.setInput('message', SAMPLE_MESSAGE);
    fixture.componentRef.setInput('detail', { message: SAMPLE_MESSAGE, attempts: [] });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No SMTP delivery attempts recorded yet',
    );
  });
});
