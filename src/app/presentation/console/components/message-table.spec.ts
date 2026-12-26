import { TestBed } from '@angular/core/testing';
import { Message, MessageDetail, MessageStatus } from '@domain/models/message.model';
import { MessageTableComponent } from './message-table';

const DLQ_MESSAGE: Message = {
  id: 'msg-dlq-01',
  correlationId: 'corr-trace-99887766',
  idempotencyKey: 'idem-dlq-01',
  recipient: 'retry@postyard.dev',
  subject: 'Simulated Failure Probe',
  body: 'Payload',
  simulateFailure: true,
  status: 'DEAD_LETTER',
  attemptCount: 3,
  maxAttempts: 3,
  workerId: 'delivery-worker-2',
  lastError: 'Simulated SMTP 421 temporary failure',
  nextRetryAt: null,
  createdAt: '2026-12-26T17:00:00Z',
  updatedAt: '2026-12-26T17:01:00Z',
  sentAt: null,
};

const SENT_MESSAGE: Message = {
  ...DLQ_MESSAGE,
  id: 'msg-sent-01',
  correlationId: 'corr-sent-11223344',
  simulateFailure: false,
  status: 'SENT',
  attemptCount: 1,
  lastError: null,
  sentAt: '2026-12-26T17:00:05Z',
};

describe('MessageTableComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MessageTableComponent],
    }).compileComponents();
  });

  it('renders trace badges and shows Replay DLQ only for DEAD_LETTER rows', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE, SENT_MESSAGE]);

    const replayed: string[] = [];
    fixture.componentInstance.replayMessage.subscribe((id) => replayed.push(id));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('corr-trace-9...');

    const replayButtons = element.querySelectorAll<HTMLButtonElement>('.btn-replay');
    expect(replayButtons).toHaveLength(1);

    replayButtons[0].click();
    expect(replayed).toEqual(['msg-dlq-01']);
  });

  it('emits status filter changes when clicking status tabs', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE]);

    const filters: Array<MessageStatus | null> = [];
    fixture.componentInstance.filterChange.subscribe((status) => filters.push(status));
    fixture.detectChanges();

    const tabs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.filter-tab',
    );
    const deadLetterTab = Array.from(tabs).find((tab) => tab.textContent?.trim() === 'DEAD LETTER');
    deadLetterTab?.click();

    expect(filters).toEqual(['DEAD_LETTER']);
  });

  it('renders expandable delivery attempt audit log for the selected message', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    const detail: MessageDetail = {
      message: DLQ_MESSAGE,
      attempts: [
        {
          id: 'att-1',
          attemptNumber: 1,
          workerId: 'delivery-worker-1',
          correlationId: 'corr-trace-99887766',
          outcome: 'FAILED',
          errorMessage: 'SMTP 421 simulated failure',
          durationMs: 14,
          createdAt: '2026-12-26T17:00:02Z',
        },
      ],
    };

    fixture.componentRef.setInput('messages', [DLQ_MESSAGE]);
    fixture.componentRef.setInput('selectedDetail', detail);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('#1');
    expect(element.textContent).toContain('delivery-worker-1');
    expect(element.textContent).toContain('14 ms');
    expect(element.textContent).toContain('SMTP 421 simulated failure');
  });
});
