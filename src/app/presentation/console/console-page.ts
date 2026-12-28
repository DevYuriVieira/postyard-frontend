import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ConsoleFeedback, DispatchStore } from '@application/store/dispatch.store';
import { formatClockTime } from '@domain/utils/time-format';
import { ComposeFormComponent } from './components/compose-form';
import { MessageTableComponent } from './components/message-table';
import { QueueMetricsComponent } from './components/queue-metrics';
import { WorkerStripComponent } from './components/worker-strip';

@Component({
  selector: 'py-console-page',
  imports: [
    QueueMetricsComponent,
    WorkerStripComponent,
    ComposeFormComponent,
    MessageTableComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="console-layout">
      <div class="telemetry-strip">
        <div class="telemetry-left">
          <div class="stream-indicator" [attr.data-state]="store.connectionState()">
            <span class="stream-dot" aria-hidden="true"></span>
            <span>SSE Stream: {{ store.connectionState() }}</span>
            @if (store.lastHeartbeatAt(); as beat) {
              <span class="beat-time">
                · last beat
                <time [attr.datetime]="beat" [title]="beat">{{ formatTime(beat) }}</time>
              </span>
            }
          </div>
          @if (store.isClusterDegraded()) {
            <span class="degraded-badge" role="status">Cluster telemetry degraded</span>
          }
        </div>

        <button
          type="button"
          class="btn-refresh"
          [disabled]="store.isLoading()"
          (click)="store.refreshAll()"
        >
          {{ store.isLoading() ? 'Syncing...' : 'Refresh Snapshot' }}
        </button>
      </div>

      @if (store.lastFeedback(); as feedback) {
        <section
          class="feedback-banner"
          [attr.data-kind]="feedback.kind"
          [attr.role]="feedback.kind === 'error' ? 'alert' : 'status'"
          [attr.aria-live]="feedback.kind === 'error' ? 'assertive' : 'polite'"
        >
          <div class="feedback-content">
            <div class="feedback-main">
              @if (feedback.problem; as problem) {
                <strong class="problem-title">
                  {{ problem.status > 0 ? problem.status + ' ' : '' }}{{ problem.title }}:
                </strong>
              }
              <span>{{ feedback.message }}</span>
            </div>

            @if (feedback.correlationId) {
              <div class="feedback-trace">
                X-Correlation-ID: <code>{{ feedback.correlationId }}</code>
              </div>
            }

            @if (fieldErrorEntries(feedback).length > 0) {
              <ul class="problem-fields">
                @for (entry of fieldErrorEntries(feedback); track entry[0]) {
                  <li>
                    <code>{{ entry[0] }}</code>: {{ entry[1] }}
                  </li>
                }
              </ul>
            }
          </div>

          <button
            type="button"
            class="btn-dismiss"
            aria-label="Dismiss notification"
            (click)="store.dismissFeedback()"
          >
            Dismiss
          </button>
        </section>
      }

      <py-queue-metrics [metrics]="store.metrics()" />

      <div class="workspace-grid">
        <py-compose-form
          [isSubmitting]="store.isSubmitting()"
          (dispatchSingle)="store.dispatchMessage($event)"
          (dispatchBatch)="store.dispatchBatch($event)"
        />
        <py-worker-strip [workers]="store.workers()" />
      </div>

      <py-message-table
        [messages]="store.filteredMessages()"
        [activeFilter]="store.statusFilter()"
        [selectedMessageId]="store.selectedMessageId()"
        [selectedDetail]="store.selectedMessageDetail()"
        [isLoading]="store.isLoading()"
        [isDetailLoading]="store.isDetailLoading()"
        [replayingMessageId]="store.replayingMessageId()"
        [page]="store.page()"
        [totalPages]="store.totalPages()"
        [totalElements]="store.totalElements()"
        (filterChange)="store.setStatusFilter($event)"
        (selectMessage)="store.loadMessageDetail($event)"
        (clearSelection)="store.clearSelectedDetail()"
        (replayMessage)="store.replayDeadLetter($event)"
        (pageChange)="store.loadPage($event)"
      />
    </div>
  `,
  styles: [
    `
      .console-layout {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
        min-width: 0;
      }

      .console-layout > * {
        min-width: 0;
      }

      .telemetry-strip {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.75rem;
      }

      .telemetry-left {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.55rem;
      }

      .stream-indicator {
        display: inline-flex;
        align-items: center;
        gap: 0.48rem;
        padding: 0.3rem 0.68rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
        color: var(--py-text-primary);
      }

      .stream-dot {
        width: 0.42rem;
        height: 0.42rem;
        border-radius: 50%;
        background-color: var(--py-text-muted);
      }

      .stream-indicator[data-state='CONNECTED'] .stream-dot {
        background-color: var(--py-signal-ok);
      }

      .stream-indicator[data-state='RECONNECTING'] .stream-dot {
        background-color: var(--py-signal-warn);
      }

      .beat-time {
        color: var(--py-text-muted);
        font-variant-numeric: tabular-nums;
      }

      .degraded-badge {
        padding: 0.28rem 0.62rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-signal-warn);
        font-family: var(--py-font-mono);
        font-size: 0.71rem;
        font-weight: 600;
      }

      .btn-refresh {
        padding: 0.38rem 0.8rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
        font-size: 0.78rem;
        font-weight: 500;
        cursor: pointer;
      }

      .btn-refresh:hover:not(:disabled) {
        background-color: var(--py-bg-subtle);
        border-color: var(--py-ink-solid);
      }

      .btn-refresh:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .workspace-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
        gap: 1.25rem;
        align-items: stretch;
      }

      .feedback-banner {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.8rem 1rem;
        border-radius: var(--py-radius-md);
        border: 1px solid var(--py-border-subtle);
        border-left: 2px solid var(--py-ink-solid);
        background-color: var(--py-bg-surface);
        font-size: 0.82rem;
        color: var(--py-text-primary);
      }

      .feedback-banner[data-kind='success'] {
        border-left-color: var(--py-signal-ok);
      }

      .feedback-banner[data-kind='error'] {
        border-left-color: var(--py-signal-err);
      }

      .feedback-content {
        display: flex;
        flex-direction: column;
        gap: 0.28rem;
      }

      .problem-title {
        margin-right: 0.35rem;
        color: var(--py-signal-err);
      }

      .feedback-trace {
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
        color: var(--py-text-secondary);
      }

      .feedback-trace code,
      .problem-fields code {
        font-family: var(--py-font-mono);
        color: var(--py-text-primary);
        background-color: var(--py-bg-subtle);
        padding: 0.08rem 0.3rem;
        border-radius: 3px;
      }

      .problem-fields {
        margin: 0.2rem 0 0;
        padding-left: 1.15rem;
        font-size: 0.76rem;
        color: var(--py-signal-err);
      }

      .btn-dismiss {
        padding: 0.25rem 0.6rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-secondary);
        font-size: 0.72rem;
        font-weight: 500;
        cursor: pointer;
        flex-shrink: 0;
      }

      .btn-dismiss:hover {
        color: var(--py-text-primary);
        border-color: var(--py-ink-solid);
      }

      @media (max-width: 1040px) {
        .workspace-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
})
export class ConsolePage implements OnInit, OnDestroy {
  readonly store = inject(DispatchStore);

  ngOnInit(): void {
    this.store.initialize();
  }

  ngOnDestroy(): void {
    this.store.disconnect();
  }

  fieldErrorEntries(feedback: ConsoleFeedback): Array<[string, string]> {
    return feedback.problem?.errors ? Object.entries(feedback.problem.errors) : [];
  }

  formatTime(iso: string): string {
    return formatClockTime(iso);
  }
}
