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
                      : 'No messages match the current filter. Dispatch a single email or 30-email batch above.'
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
        padding: 1.1rem 1.25rem;
        border-bottom: 1px solid var(--py-border-subtle);
      }
      .table-title {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--py-text-primary);
      }
      .table-subtitle {
        margin: 0.2rem 0 0;
        font-size: 0.78rem;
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
        padding: 0.7rem 1rem;
        text-align: left;
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--py-text-muted);
        background-color: rgba(15, 23, 42, 0.6);
        border-bottom: 1px solid var(--py-border-subtle);
      }
      td {
        padding: 0.75rem 1rem;
        border-bottom: 1px solid var(--py-border-subtle);
        vertical-align: middle;
      }
      .expanded-row td {
        background-color: rgba(30, 41, 59, 0.45);
        border-bottom: none;
      }
      .status-pill {
        display: inline-block;
        padding: 0.22rem 0.55rem;
        border-radius: 999px;
        font-family: var(--py-font-mono);
        font-size: 0.68rem;
        font-weight: 700;
        border: 1px solid var(--py-border-strong);
      }
      .status-pill[data-status='QUEUED'] {
        color: var(--py-status-queued);
        background-color: rgba(56, 189, 248, 0.12);
        border-color: rgba(56, 189, 248, 0.35);
      }
      .status-pill[data-status='PROCESSING'] {
        color: var(--py-status-processing);
        background-color: rgba(167, 139, 250, 0.14);
        border-color: rgba(167, 139, 250, 0.4);
      }
      .status-pill[data-status='RETRY_SCHEDULED'] {
        color: var(--py-status-retry);
        background-color: rgba(245, 158, 11, 0.14);
        border-color: rgba(245, 158, 11, 0.4);
      }
      .status-pill[data-status='SENT'] {
        color: var(--py-status-sent);
        background-color: rgba(34, 197, 94, 0.14);
        border-color: rgba(34, 197, 94, 0.4);
      }
      .status-pill[data-status='DEAD_LETTER'] {
        color: #fca5a5;
        background-color: rgba(239, 68, 68, 0.16);
        border-color: rgba(239, 68, 68, 0.45);
      }
      .recipient-line {
        display: flex;
        align-items: center;
        gap: 0.45rem;
      }
      .recipient {
        font-weight: 600;
        color: var(--py-text-primary);
      }
      .sim-badge {
        padding: 0.1rem 0.35rem;
        border-radius: 4px;
        background-color: rgba(245, 158, 11, 0.16);
        color: var(--py-status-retry);
        font-family: var(--py-font-mono);
        font-size: 0.62rem;
        font-weight: 700;
      }
      .subject {
        margin-top: 0.18rem;
        font-size: 0.76rem;
        color: var(--py-text-secondary);
      }
      .trace-badge {
        display: inline-block;
        max-width: 9.5rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding: 0.2rem 0.45rem;
        border-radius: 4px;
        background-color: var(--py-bg-elevated);
        border: 1px solid var(--py-border-strong);
        color: var(--py-accent);
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
        cursor: pointer;
      }
      .trace-badge:hover {
        border-color: var(--py-accent);
      }
      .mono-cell {
        font-family: var(--py-font-mono);
        font-size: 0.75rem;
        color: var(--py-text-secondary);
      }
      .worker-id {
        color: var(--py-text-primary);
      }
      .attempts-meta {
        margin-top: 0.15rem;
        font-size: 0.7rem;
        color: var(--py-text-muted);
      }
      .col-actions {
        text-align: right;
        white-space: nowrap;
      }
      .action-group {
        display: inline-flex;
        gap: 0.45rem;
      }
      .btn-audit,
      .btn-replay,
      .btn-pager {
        padding: 0.32rem 0.65rem;
        border-radius: var(--py-radius-sm);
        font-size: 0.74rem;
        font-weight: 600;
        cursor: pointer;
      }
      .btn-audit,
      .btn-pager {
        background-color: var(--py-bg-elevated);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
      }
      .btn-replay {
        background-color: rgba(239, 68, 68, 0.16);
        border: 1px solid rgba(239, 68, 68, 0.45);
        color: #fca5a5;
      }
      .btn-replay:hover:not(:disabled) {
        background-color: rgba(239, 68, 68, 0.28);
      }
      .btn-replay:disabled,
      .btn-pager:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .audit-drawer-row td {
        padding: 0 1rem 1rem;
        background-color: rgba(30, 41, 59, 0.45);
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
        padding: 0.85rem 1.25rem;
        border-top: 1px solid var(--py-border-subtle);
      }
      .page-summary {
        font-family: var(--py-font-mono);
        font-size: 0.74rem;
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
