import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Message, MessageDetail } from '@domain/models/message.model';
import { formatClockTime } from '@domain/utils/time-format';

@Component({
  selector: 'py-attempt-audit-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="audit-drawer">
      <div class="audit-meta">
        <span><strong>Message ID</strong> {{ message().id }}</span>
        <span><strong>Correlation ID</strong> {{ message().correlationId }}</span>
        @if (message().idempotencyKey; as key) {
          <span><strong>Idempotency-Key</strong> {{ key }}</span>
        }
      </div>

      @if (message().lastError; as err) {
        <div class="audit-error">Last error: {{ err }}</div>
      }

      @if (isLoading()) {
        <p class="audit-empty">Loading delivery attempts...</p>
      } @else if (detail(); as current) {
        @if (current.attempts.length > 0) {
          <div class="attempts-list">
            @for (attempt of current.attempts; track attempt.id) {
              <div class="attempt-item">
                <span class="attempt-num">#{{ attempt.attemptNumber }}</span>
                <span class="attempt-outcome" [attr.data-outcome]="attempt.outcome">
                  {{ attempt.outcome }}
                </span>
                <span class="attempt-worker">{{ attempt.workerId }}</span>
                <span class="attempt-duration">{{ attempt.durationMs }} ms</span>
                <span class="attempt-trace" [title]="attempt.correlationId">
                  {{ shortId(attempt.correlationId) }}
                </span>
                <time class="attempt-time" [attr.datetime]="attempt.createdAt" [title]="attempt.createdAt">
                  {{ formatTime(attempt.createdAt) }}
                </time>
                @if (attempt.errorMessage) {
                  <span class="attempt-err">{{ attempt.errorMessage }}</span>
                }
              </div>
            }
          </div>
        } @else {
          <p class="audit-empty">
            No SMTP delivery attempts recorded yet. Waiting for worker pickup.
          </p>
        }
      }
    </div>
  `,
  styles: [
    `
      .audit-drawer {
        padding: 0.9rem 1rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
        border-left: 2px solid var(--py-ink-solid);
      }

      .audit-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 1.1rem;
        font-family: var(--py-font-mono);
        font-size: 0.71rem;
        color: var(--py-text-primary);
        margin-bottom: 0.65rem;
      }

      .audit-meta strong {
        color: var(--py-text-muted);
        font-weight: 500;
        margin-right: 0.25rem;
      }

      .audit-error {
        margin-bottom: 0.65rem;
        padding: 0.42rem 0.65rem;
        border-radius: 4px;
        background-color: var(--py-bg-canvas);
        border: 1px solid var(--py-border-subtle);
        border-left: 2px solid var(--py-signal-err);
        color: var(--py-signal-err);
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
      }

      .attempts-list {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }

      .attempt-item {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.7rem;
        padding: 0.44rem 0.65rem;
        border-radius: 4px;
        background-color: var(--py-bg-canvas);
        border: 1px solid var(--py-border-subtle);
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
        font-variant-numeric: tabular-nums;
      }

      .attempt-num {
        font-weight: 600;
        color: var(--py-text-primary);
      }

      .attempt-outcome[data-outcome='SENT'] {
        color: var(--py-signal-ok);
        font-weight: 600;
      }

      .attempt-outcome[data-outcome='FAILED'] {
        color: var(--py-signal-err);
        font-weight: 600;
      }

      .attempt-worker {
        color: var(--py-text-primary);
        font-weight: 500;
      }

      .attempt-duration,
      .attempt-trace,
      .attempt-time {
        color: var(--py-text-secondary);
      }

      .attempt-err {
        color: var(--py-text-secondary);
        width: 100%;
      }

      .audit-empty {
        margin: 0;
        color: var(--py-text-muted);
        font-size: 0.79rem;
      }
    `,
  ],
})
export class AttemptAuditDrawerComponent {
  readonly message = input.required<Message>();
  readonly detail = input<MessageDetail | null>(null);
  readonly isLoading = input(false);

  shortId(value: string): string {
    return value.length > 12 ? `${value.slice(0, 12)}...` : value;
  }

  formatTime(iso: string): string {
    return formatClockTime(iso);
  }
}
