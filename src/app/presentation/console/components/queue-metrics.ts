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
    <section class="metrics-strip" aria-label="Queue and delivery metrics">
      <article class="kpi-cell">
        <div class="kpi-label">Pending</div>
        <div class="kpi-value">{{ pendingCount() }}</div>
        <div class="kpi-meta">
          {{ metrics().queuedCount }} queued · {{ metrics().processingCount }} active · stream
          {{ metrics().jobsStreamLength }}
        </div>
      </article>

      <article class="kpi-cell">
        <div class="kpi-label">Retrying</div>
        <div class="kpi-value">{{ metrics().retryScheduledCount }}</div>
        <div class="kpi-meta">ZSET backoff depth: {{ metrics().retryQueueSize }}</div>
      </article>

      <article class="kpi-cell">
        <div class="kpi-label">Sent</div>
        <div class="kpi-value">{{ metrics().sentCount }}</div>
        <div class="kpi-meta">Terminal SMTP 250 OK</div>
      </article>

      <article class="kpi-cell kpi-dlq" [class.has-alert]="metrics().deadLetterCount > 0">
        <div class="kpi-label">Dead-Letter</div>
        <div class="kpi-value">{{ metrics().deadLetterCount }}</div>
        <div class="kpi-meta">DLQ stream: {{ metrics().dlqStreamLength }}</div>
      </article>

      <article class="kpi-cell kpi-mailpit">
        <div class="kpi-label">SMTP Sink</div>
        <a
          class="mailpit-link"
          [href]="mailpitUrl()"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>Open Mailpit Inbox</span>
          <span class="arrow" aria-hidden="true">&#8599;</span>
        </a>
        <div class="kpi-meta">Inspect rendered HTML (:8025)</div>
      </article>
    </section>
  `,
  styles: [
    `
      .metrics-strip {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
        border-radius: var(--py-radius-md);
        overflow: hidden;
      }

      .kpi-cell {
        display: flex;
        flex-direction: column;
        gap: 0.32rem;
        padding: 1rem 1.15rem;
        border-right: 1px solid var(--py-border-subtle);
      }

      .kpi-cell:last-child {
        border-right: none;
      }

      .kpi-label {
        font-size: 0.71rem;
        font-weight: 500;
        color: var(--py-text-secondary);
      }

      .kpi-value {
        font-family: var(--py-font-mono);
        font-size: 1.65rem;
        font-weight: 600;
        line-height: 1.12;
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
        color: var(--py-text-primary);
      }

      .kpi-meta {
        font-family: var(--py-font-mono);
        font-size: 0.69rem;
        color: var(--py-text-muted);
        font-variant-numeric: tabular-nums;
      }

      .kpi-dlq.has-alert .kpi-value {
        color: var(--py-signal-err);
      }

      .kpi-mailpit {
        background-color: var(--py-bg-subtle);
        justify-content: space-between;
      }

      .mailpit-link {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.44rem 0.68rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
        font-size: 0.79rem;
        font-weight: 500;
        text-decoration: none;
        transition: border-color 120ms ease, background-color 120ms ease;
      }

      .mailpit-link .arrow {
        font-family: var(--py-font-mono);
        color: var(--py-text-secondary);
      }

      .mailpit-link:hover {
        border-color: var(--py-ink-solid);
        background-color: var(--py-bg-hover);
      }

      @media (max-width: 1080px) {
        .metrics-strip {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .kpi-cell {
          border-bottom: 1px solid var(--py-border-subtle);
        }

        .kpi-cell:nth-child(2n) {
          border-right: none;
        }

        .kpi-mailpit {
          grid-column: span 2;
          border-right: none;
          border-bottom: none;
        }
      }

      @media (max-width: 640px) {
        .metrics-strip {
          grid-template-columns: 1fr;
        }

        .kpi-cell {
          border-right: none;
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
