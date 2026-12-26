import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { QueueMetrics } from '@domain/models/worker.model';

export function resolveDefaultMailpitUrl(hostname?: string): string {
  const host =
    hostname ||
    (typeof globalThis.location?.hostname === 'string' && globalThis.location.hostname.length > 0
      ? globalThis.location.hostname
      : 'localhost');
  return `http://${host}:8025`;
}

@Component({
  selector: 'py-queue-metrics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="metrics-bar" aria-label="Queue and delivery metrics">
      <div class="kpi-grid">
        <article class="kpi-card kpi-pending">
          <div class="kpi-label">Pending</div>
          <div class="kpi-value">{{ pendingCount() }}</div>
          <div class="kpi-meta">
            {{ metrics().queuedCount }} queued · {{ metrics().processingCount }} active · stream
            {{ metrics().jobsStreamLength }}
          </div>
        </article>

        <article class="kpi-card kpi-retry">
          <div class="kpi-label">Retrying</div>
          <div class="kpi-value">{{ metrics().retryScheduledCount }}</div>
          <div class="kpi-meta">ZSET backoff depth: {{ metrics().retryQueueSize }}</div>
        </article>

        <article class="kpi-card kpi-sent">
          <div class="kpi-label">Sent</div>
          <div class="kpi-value">{{ metrics().sentCount }}</div>
          <div class="kpi-meta">Terminal SMTP 250 OK</div>
        </article>

        <article class="kpi-card kpi-dlq" [class.has-alert]="metrics().deadLetterCount > 0">
          <div class="kpi-label">Dead-Letter</div>
          <div class="kpi-value">{{ metrics().deadLetterCount }}</div>
          <div class="kpi-meta">DLQ stream: {{ metrics().dlqStreamLength }}</div>
        </article>

        <article class="kpi-card kpi-mailpit">
          <div class="kpi-label">SMTP Sink</div>
          <a
            class="mailpit-link"
            [href]="mailpitUrl()"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Mailpit Inbox
            <span aria-hidden="true">-&gt;</span>
          </a>
          <div class="kpi-meta">Inspect delivered messages (:8025)</div>
        </article>
      </div>
    </section>
  `,
  styles: [
    `
      .metrics-bar {
        width: 100%;
      }

      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 0.85rem;
      }

      .kpi-card {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        padding: 1rem 1.1rem;
        border-radius: var(--py-radius-md);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
        border-top: 3px solid var(--py-border-strong);
      }

      .kpi-pending {
        border-top-color: var(--py-status-queued);
      }

      .kpi-retry {
        border-top-color: var(--py-status-retry);
      }

      .kpi-sent {
        border-top-color: var(--py-status-sent);
      }

      .kpi-dlq {
        border-top-color: var(--py-status-dlq);
      }

      .kpi-dlq.has-alert {
        background-color: rgba(239, 68, 68, 0.08);
        border-color: rgba(239, 68, 68, 0.35);
      }

      .kpi-mailpit {
        border-top-color: var(--py-accent);
        justify-content: space-between;
      }

      .kpi-label {
        font-size: 0.72rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--py-text-secondary);
      }

      .kpi-value {
        font-family: var(--py-font-mono);
        font-size: 1.75rem;
        font-weight: 700;
        line-height: 1.1;
        color: var(--py-text-primary);
      }

      .kpi-meta {
        font-family: var(--py-font-mono);
        font-size: 0.72rem;
        color: var(--py-text-muted);
      }

      .mailpit-link {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.45rem 0.7rem;
        border-radius: var(--py-radius-sm);
        background-color: rgba(56, 189, 248, 0.12);
        border: 1px solid rgba(56, 189, 248, 0.35);
        color: var(--py-accent);
        font-size: 0.82rem;
        font-weight: 600;
        text-decoration: none;
        transition: background-color 140ms ease;
      }

      .mailpit-link:hover {
        background-color: rgba(56, 189, 248, 0.2);
      }

      @media (max-width: 1080px) {
        .kpi-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .kpi-mailpit {
          grid-column: span 2;
        }
      }

      @media (max-width: 640px) {
        .kpi-grid {
          grid-template-columns: 1fr;
        }

        .kpi-mailpit {
          grid-column: span 1;
        }
      }
    `,
  ],
})
export class QueueMetricsComponent {
  readonly metrics = input.required<QueueMetrics>();
  readonly mailpitUrl = input(resolveDefaultMailpitUrl());

  readonly pendingCount = computed(
    () => this.metrics().queuedCount + this.metrics().processingCount,
  );
}
