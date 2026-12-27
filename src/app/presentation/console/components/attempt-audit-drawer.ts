import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Message, MessageDetail } from '@domain/models/message.model';
import { formatClockTime } from '@domain/utils/time-format';

@Component({
  selector: 'py-attempt-audit-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="audit-drawer">
      <div class="audit-meta">
        <span><strong>Message ID:</strong> {{ message().id }}</span>
        <span><strong>Correlation ID:</strong> {{ message().correlationId }}</span>
        @if (message().idempotencyKey; as key) {
          <span><strong>Idempotency-Key:</strong> {{ key }}</span>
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
        padding: 0.85rem 1rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-canvas);
        border: 1px solid var(--py-border-strong);
      }

      .audit-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
        color: var(--py-text-secondary);
        margin-bottom: 0.65rem;
      }

      .audit-meta strong {
        color: var(--py-text-muted);
      }

      .audit-error {
        margin-bottom: 0.65rem;
        padding: 0.45rem 0.65rem;
        border-radius: 4px;
        background-color: rgba(239, 68, 68, 0.12);
        color: #fca5a5;
        font-family: var(--py-font-mono);
        font-size: 0.74rem;
      }

      .attempts-list {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
      }

      .attempt-item {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.65rem;
        padding: 0.45rem 0.65rem;
        border-radius: 4px;
        background-color: var(--py-bg-surface);
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
      }

      .attempt-num {
        font-weight: 700;
        color: var(--py-text-primary);
      }

      .attempt-outcome[data-outcome='SENT'] {
        color: var(--py-status-sent);
        font-weight: 700;
      }

      .attempt-outcome[data-outcome='FAILED'] {
        color: #fca5a5;
        font-weight: 700;
      }

      .attempt-worker {
        color: var(--py-accent);
      }

      .attempt-duration,
      .attempt-trace,
      .attempt-time {
        color: var(--py-text-secondary);
      }

      .attempt-err {
        color: #fca5a5;
        width: 100%;
      }

      .audit-empty {
        margin: 0;
        color: var(--py-text-muted);
        font-size: 0.8rem;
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
