import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Message, MessageDetail, MessageStatus } from '@domain/models/message.model';
import { formatClockTime } from '@domain/utils/time-format';
import { AttemptAuditDrawerComponent } from './attempt-audit-drawer';
import { STATUS_TABS, StatusFilterTabsComponent } from './status-filter-tabs';

@Component({
  selector: 'py-message-table',
  imports: [AttemptAuditDrawerComponent, StatusFilterTabsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="table-card" aria-label="Dispatched messages">
      <div class="table-header">
        <div>
          <h2 class="table-title">Delivery Ledger</h2>
          <p class="table-subtitle">
            Real-time state transitions via SSE with per-attempt SMTP audit trail
          </p>
        </div>

        <py-status-filter-tabs
          [activeFilter]="activeFilter()"
          controlsId="py-ledger-tabpanel"
          (filterChange)="filterChange.emit($event)"
        />
      </div>

      <div
        id="py-ledger-tabpanel"
        class="table-scroll"
        role="tabpanel"
        [attr.aria-labelledby]="activeTabId()"
      >
        <table>
          <caption class="sr-only">Email dispatch delivery ledger</caption>
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">Recipient &amp; Subject</th>
              <th scope="col">Trace ID</th>
              <th scope="col">Worker / Attempts</th>
              <th scope="col">Updated</th>
              <th scope="col" class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (message of messages(); track message.id) {
              <tr [class.expanded-row]="isSelected(message.id)">
                <td>
                  <span class="status-pill" [attr.data-status]="message.status">
                    <span class="status-dot" aria-hidden="true"></span>
                    {{ message.status }}
                  </span>
                </td>
                <td>
                  <div class="recipient-line">
                    <span class="recipient">{{ message.recipient }}</span>
                    @if (message.simulateFailure) {
                      <span class="sim-badge">SIM FAIL</span>
                    }
                  </div>
                  <div class="subject">{{ message.subject }}</div>
                </td>
                <td>
                  <button
                    type="button"
                    class="trace-badge"
                    [title]="'Copy X-Correlation-ID: ' + message.correlationId"
                    (click)="copyCorrelationId(message.correlationId)"
                  >
                    @if (copiedCorrelationId() === message.correlationId) {
                      Copied!
                    } @else {
                      {{ message.correlationId }}<span class="sr-only"> (copy correlation ID)</span>
                    }
                  </button>
                </td>
                <td class="mono-cell">
                  <div class="worker-id">{{ message.workerId ?? 'unassigned' }}</div>
                  <div class="attempts-meta">
                    {{ message.attemptCount }} / {{ message.maxAttempts }} attempts
                  </div>
                </td>
                <td class="mono-cell">
                  <time [attr.datetime]="message.updatedAt" [title]="message.updatedAt">
                    {{ formatTimestamp(message.updatedAt) }}
                  </time>
                </td>
                <td class="col-actions">
                  <div class="action-group">
                    <button
                      type="button"
                      class="btn-audit"
                      [attr.aria-expanded]="isSelected(message.id)"
                      (click)="toggleAudit(message.id)"
                    >
                      {{ isSelected(message.id) ? 'Hide Audit' : 'Audit Log' }}
                    </button>

                    @if (message.status === 'DEAD_LETTER') {
                      <button
                        type="button"
                        class="btn-replay"
                        [disabled]="replayingMessageId() === message.id"
                        (click)="replayMessage.emit(message.id)"
                      >
                        {{ replayingMessageId() === message.id ? 'Replaying...' : 'Replay DLQ' }}
                      </button>
                    }
                  </div>
                </td>
              </tr>

              @if (isSelected(message.id)) {
                <tr class="audit-drawer-row">
                  <td colspan="6">
                    <py-attempt-audit-drawer
                      [message]="message"
                      [detail]="selectedDetail()"
                      [isLoading]="isDetailLoading()"
                    />
                  </td>
                </tr>
              }
            } @empty {
              <tr>
                <td colspan="6" class="empty-cell">
                  {{
                    isLoading()
                      ? 'Loading messages...'
                      : 'No messages match the current filter. Dispatch a single email or batch above.'
                  }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPages() > 1 || totalElements() > 0) {
        <footer class="table-footer">
          <span class="page-summary">
            Showing {{ messages().length }} of {{ totalElements() }} messages (page {{ page() + 1 }}
            of {{ totalPages() > 0 ? totalPages() : 1 }})
          </span>
          <div class="pager-buttons">
            <button
              type="button"
              class="btn-pager"
              [disabled]="page() <= 0"
              (click)="pageChange.emit(page() - 1)"
            >
              Previous
            </button>
            <button
              type="button"
              class="btn-pager"
              [disabled]="page() + 1 >= totalPages()"
              (click)="pageChange.emit(page() + 1)"
            >
              Next
            </button>
          </div>
        </footer>
      }
    </section>
  `,
  styles: [
    `
      .table-card {
        border-radius: var(--py-radius-md);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
        overflow: hidden;
      }
      .table-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.9rem;
        padding: 1rem 1.25rem;
        border-bottom: 1px solid var(--py-border-subtle);
      }
      .table-title {
        margin: 0;
        font-size: 0.92rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: var(--py-text-primary);
      }
      .table-subtitle {
        margin: 0.18rem 0 0;
        font-size: 0.76rem;
        color: var(--py-text-secondary);
      }
      .table-scroll {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.82rem;
      }
      th {
        padding: 0.62rem 1rem;
        text-align: left;
        font-size: 0.68rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--py-text-muted);
        background-color: var(--py-bg-canvas);
        border-bottom: 1px solid var(--py-border-subtle);
      }
      td {
        padding: 0.72rem 1rem;
        border-bottom: 1px solid var(--py-border-subtle);
        vertical-align: middle;
      }
      tbody tr:not(.audit-drawer-row):hover td {
        background-color: var(--py-bg-canvas);
      }
      .expanded-row td {
        background-color: var(--py-bg-canvas);
        border-bottom: none;
      }
      .status-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.42rem;
        font-family: var(--py-font-mono);
        font-size: 0.7rem;
        font-weight: 600;
        color: var(--py-text-primary);
        white-space: nowrap;
      }
      .status-dot {
        width: 0.42rem;
        height: 0.42rem;
        border-radius: 50%;
        background-color: var(--py-text-muted);
        flex-shrink: 0;
      }
      .status-pill[data-status='PROCESSING'] .status-dot {
        background-color: var(--py-ink-solid);
      }
      .status-pill[data-status='RETRY_SCHEDULED'] .status-dot {
        background-color: var(--py-signal-warn);
      }
      .status-pill[data-status='SENT'] .status-dot {
        background-color: var(--py-signal-ok);
      }
      .status-pill[data-status='DEAD_LETTER'] {
        color: var(--py-signal-err);
      }
      .status-pill[data-status='DEAD_LETTER'] .status-dot {
        background-color: var(--py-signal-err);
      }
      .recipient-line {
        display: flex;
        align-items: center;
        gap: 0.45rem;
      }
      .recipient {
        font-weight: 500;
        color: var(--py-text-primary);
      }
      .sim-badge {
        padding: 0.06rem 0.34rem;
        border-radius: 3px;
        background-color: var(--py-bg-subtle);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-secondary);
        font-family: var(--py-font-mono);
        font-size: 0.61rem;
        font-weight: 600;
      }
      .subject {
        margin-top: 0.14rem;
        font-size: 0.76rem;
        color: var(--py-text-secondary);
      }
      .trace-badge {
        display: inline-block;
        max-width: 9.5rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding: 0.18rem 0.45rem;
        border-radius: 4px;
        background-color: var(--py-bg-subtle);
        border: 1px solid var(--py-border-subtle);
        color: var(--py-text-primary);
        font-family: var(--py-font-mono);
        font-size: 0.71rem;
        cursor: pointer;
      }
      .trace-badge:hover {
        border-color: var(--py-ink-solid);
        background-color: var(--py-bg-hover);
      }
      .mono-cell {
        font-family: var(--py-font-mono);
        font-size: 0.74rem;
        font-variant-numeric: tabular-nums;
        color: var(--py-text-secondary);
      }
      .worker-id {
        color: var(--py-text-primary);
        font-weight: 500;
      }
      .attempts-meta {
        margin-top: 0.12rem;
        font-size: 0.69rem;
        color: var(--py-text-muted);
      }
      .col-actions {
        text-align: right;
        white-space: nowrap;
      }
      .action-group {
        display: inline-flex;
        gap: 0.4rem;
      }
      .btn-audit,
      .btn-replay,
      .btn-pager {
        padding: 0.3rem 0.62rem;
        border-radius: var(--py-radius-sm);
        font-size: 0.73rem;
        font-weight: 500;
        cursor: pointer;
      }
      .btn-audit,
      .btn-pager {
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
      }
      .btn-audit:hover,
      .btn-pager:hover:not(:disabled) {
        background-color: var(--py-bg-subtle);
        border-color: var(--py-ink-solid);
      }
      .btn-replay {
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-signal-err);
      }
      .btn-replay:hover:not(:disabled) {
        background-color: var(--py-bg-subtle);
        border-color: var(--py-signal-err);
      }
      .btn-replay:disabled,
      .btn-pager:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .audit-drawer-row td {
        padding: 0 1rem 1rem;
        background-color: var(--py-bg-canvas);
      }
      .empty-cell {
        padding: 2rem 1rem;
        text-align: center;
        color: var(--py-text-muted);
        font-size: 0.8rem;
      }
      .table-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.6rem;
        padding: 0.78rem 1.25rem;
        background-color: var(--py-bg-canvas);
        border-top: 1px solid var(--py-border-subtle);
      }
      .page-summary {
        font-family: var(--py-font-mono);
        font-size: 0.73rem;
        font-variant-numeric: tabular-nums;
        color: var(--py-text-secondary);
      }
      .pager-buttons {
        display: flex;
        gap: 0.45rem;
      }
    `,
  ],
})
export class MessageTableComponent {
  private readonly destroyRef = inject(DestroyRef);
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly messages = input.required<readonly Message[]>();
  readonly activeFilter = input<MessageStatus | null>(null);
  readonly selectedMessageId = input<string | null>(null);
  readonly selectedDetail = input<MessageDetail | null>(null);
  readonly isLoading = input(false);
  readonly isDetailLoading = input(false);
  readonly replayingMessageId = input<string | null>(null);
  readonly page = input(0);
  readonly totalPages = input(0);
  readonly totalElements = input(0);

  readonly filterChange = output<MessageStatus | null>();
  readonly selectMessage = output<string>();
  readonly clearSelection = output<void>();
  readonly replayMessage = output<string>();
  readonly pageChange = output<number>();

  readonly copiedCorrelationId = signal<string | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.copyTimer !== null) {
        clearTimeout(this.copyTimer);
      }
    });
  }

  activeTabId(): string {
    return STATUS_TABS.find((tab) => tab.value === this.activeFilter())?.id ?? 'py-tab-all';
  }

  isSelected(id: string): boolean {
    const explicitId = this.selectedMessageId();
    return explicitId !== null ? explicitId === id : this.selectedDetail()?.message.id === id;
  }

  toggleAudit(id: string): void {
    if (this.isSelected(id)) {
      this.clearSelection.emit();
      return;
    }
    this.selectMessage.emit(id);
  }

  copyCorrelationId(correlationId: string): void {
    void globalThis.navigator?.clipboard?.writeText?.(correlationId);
    this.copiedCorrelationId.set(correlationId);
    if (this.copyTimer !== null) {
      clearTimeout(this.copyTimer);
    }
    this.copyTimer = setTimeout(() => {
      this.copiedCorrelationId.set(null);
      this.copyTimer = null;
    }, 1500);
  }

  formatTimestamp(iso: string): string {
    return formatClockTime(iso);
  }
}
