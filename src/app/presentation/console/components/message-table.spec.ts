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
  correlationId: 'short-corr',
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

  it('renders trace badges, scope=col headers, SIM FAIL badge, and Replay DLQ only on DEAD_LETTER', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE, SENT_MESSAGE]);

    const replayed: string[] = [];
    fixture.componentInstance.replayMessage.subscribe((id) => replayed.push(id));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('corr-trace-99887766');
    expect(element.textContent).toContain('short-corr');
    expect(element.querySelectorAll('th[scope="col"]')).toHaveLength(6);
    expect(element.querySelectorAll('.sim-badge')).toHaveLength(1);

    const replayButtons = element.querySelectorAll<HTMLButtonElement>('.btn-replay');
    expect(replayButtons).toHaveLength(1);

    replayButtons[0].click();
    expect(replayed).toEqual(['msg-dlq-01']);
  });

  it('emits status filter changes, enforces roving tabindex, and supports Arrow/Home/End keys', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE]);
    fixture.componentRef.setInput('activeFilter', null);

    const filters: Array<MessageStatus | null> = [];
    fixture.componentInstance.filterChange.subscribe((status) => filters.push(status));
    fixture.detectChanges();

    const tabs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.filter-tab',
    );
    expect(tabs[0].getAttribute('tabindex')).toBe('0');
    expect(tabs[1].getAttribute('tabindex')).toBe('-1');

    tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    tabs[5].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));

    expect(filters).toEqual(['QUEUED', 'DEAD_LETTER', null, 'DEAD_LETTER']);
  });

  it('copies correlationId to clipboard and shows temporary Copied feedback', () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE]);
    fixture.detectChanges();

    const traceBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.trace-badge',
    );
    traceBtn?.click();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith('corr-trace-99887766');
    expect(traceBtn?.textContent?.trim()).toBe('Copied!');

    vi.advanceTimersByTime(1500);
    fixture.detectChanges();
    expect(traceBtn?.textContent).toContain('corr-trace-99887766');
    vi.useRealTimers();
  });

  it('toggles audit selection emitting selectMessage then clearSelection', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE]);

    const selected: string[] = [];
    let cleared = 0;
    fixture.componentInstance.selectMessage.subscribe((id) => selected.push(id));
    fixture.componentInstance.clearSelection.subscribe(() => {
      cleared += 1;
    });
    fixture.detectChanges();

    const auditButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.btn-audit',
    );
    auditButton?.click();
    expect(selected).toEqual(['msg-dlq-01']);

    const detail: MessageDetail = { message: DLQ_MESSAGE, attempts: [] };
    fixture.componentRef.setInput('selectedDetail', detail);
    fixture.detectChanges();

    expect(auditButton?.getAttribute('aria-expanded')).toBe('true');
    auditButton?.click();
    expect(cleared).toBe(1);
  });

  it('disables Replay DLQ with Replaying label when replayingMessageId matches row', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [DLQ_MESSAGE]);
    fixture.componentRef.setInput('replayingMessageId', 'msg-dlq-01');
    fixture.detectChanges();

    const replayBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.btn-replay',
    );
    expect(replayBtn?.disabled).toBe(true);
    expect(replayBtn?.textContent?.trim()).toBe('Replaying...');
  });

  it('emits pagination events and enforces Previous/Next boundary disabling', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', [SENT_MESSAGE]);
    fixture.componentRef.setInput('page', 0);
    fixture.componentRef.setInput('totalPages', 2);
    fixture.componentRef.setInput('totalElements', 25);

    const pages: number[] = [];
    fixture.componentInstance.pageChange.subscribe((next) => pages.push(next));
    fixture.detectChanges();

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.btn-pager',
    );
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(false);
    buttons[1].click();
    expect(pages).toEqual([1]);

    fixture.componentRef.setInput('page', 1);
    fixture.detectChanges();
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[1].disabled).toBe(true);
    buttons[0].click();
    expect(pages).toEqual([1, 0]);
  });

  it('renders loading copy when empty and loading, and empty guidance otherwise', () => {
    const fixture = TestBed.createComponent(MessageTableComponent);
    fixture.componentRef.setInput('messages', []);
    fixture.componentRef.setInput('isLoading', true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading messages...');

    fixture.componentRef.setInput('isLoading', false);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No messages match the current filter',
    );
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
