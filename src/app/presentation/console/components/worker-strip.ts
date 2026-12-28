import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActiveWorker } from '@domain/models/worker.model';
import { formatClockTime } from '@domain/utils/time-format';

const HEARTBEAT_STALE_THRESHOLD_MS = 12_000;
const HEARTBEAT_CLOCK_TICK_MS = 3_000;

@Component({
  selector: 'py-worker-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="worker-panel" aria-label="Active delivery workers">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Scaled Delivery Workers</h2>
          <p class="panel-subtitle">
            Replicas on <code>queue_net</code> polling <code>postyard:stream:jobs</code>
          </p>
        </div>
        <span class="worker-count-badge" [class.empty]="workers().length === 0">
          {{ workers().length }} {{ workers().length === 1 ? 'active replica' : 'active replicas' }}
        </span>
      </div>

      <div class="worker-list">
        @for (worker of workers(); track worker.hostname) {
          <article class="worker-row">
            <div class="worker-top">
              <div class="worker-identity">
                <span
                  class="pulse-dot"
                  [class.stale]="isHeartbeatStale(worker.lastBeatAt)"
                  aria-hidden="true"
                ></span>
                <span class="worker-host" [title]="worker.hostname">{{ worker.hostname }}</span>
              </div>
              <span class="heartbeat-label" [class.stale]="isHeartbeatStale(worker.lastBeatAt)">
                {{ isHeartbeatStale(worker.lastBeatAt) ? 'STALE' : 'HEALTHY' }}
              </span>
            </div>

            <dl class="worker-stats">
              <div>
                <dt>Processed</dt>
                <dd class="stat-strong">{{ worker.processedCount }}</dd>
              </div>
              <div>
                <dt>Last Beat</dt>
                <dd>
                  <time [attr.datetime]="worker.lastBeatAt" [title]="worker.lastBeatAt">
                    {{ formatTime(worker.lastBeatAt) }}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Started</dt>
                <dd>
                  <time [attr.datetime]="worker.startedAt" [title]="worker.startedAt">
                    {{ formatTime(worker.startedAt) }}
                  </time>
                </dd>
              </div>
            </dl>
          </article>
        } @empty {
          <div class="worker-empty">
            No active worker heartbeats detected. Start replicas with
            <code>docker compose up --scale delivery-worker=3</code>.
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .worker-panel {
        height: 100%;
        padding: 1.15rem 1.25rem;
        border-radius: var(--py-radius-md);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
      }

      .panel-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 0.95rem;
      }

      .panel-title {
        margin: 0;
        font-size: 0.92rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: var(--py-text-primary);
      }

      .panel-subtitle {
        margin: 0.18rem 0 0;
        font-size: 0.76rem;
        color: var(--py-text-secondary);
      }

      .panel-subtitle code,
      .worker-empty code {
        font-family: var(--py-font-mono);
        font-size: 0.7rem;
        color: var(--py-text-primary);
        background-color: var(--py-bg-subtle);
        padding: 0.08rem 0.28rem;
        border-radius: 3px;
      }

      .worker-count-badge {
        padding: 0.22rem 0.55rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-subtle);
        border: 1px solid var(--py-border-subtle);
        color: var(--py-text-primary);
        font-family: var(--py-font-mono);
        font-size: 0.7rem;
        font-weight: 500;
        white-space: nowrap;
      }

      .worker-count-badge.empty {
        color: var(--py-signal-warn);
      }

      .worker-list {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }

      .worker-row {
        padding: 0.75rem 0.9rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-canvas);
        border: 1px solid var(--py-border-subtle);
      }

      .worker-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
        margin-bottom: 0.55rem;
      }

      .worker-identity {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        min-width: 0;
      }

      .pulse-dot {
        width: 0.42rem;
        height: 0.42rem;
        border-radius: 50%;
        background-color: var(--py-signal-ok);
        flex-shrink: 0;
      }

      .pulse-dot.stale {
        background-color: var(--py-signal-warn);
      }

      .worker-host {
        font-family: var(--py-font-mono);
        font-size: 0.77rem;
        font-weight: 600;
        color: var(--py-text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .heartbeat-label {
        font-family: var(--py-font-mono);
        font-size: 0.64rem;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: var(--py-text-muted);
        flex-shrink: 0;
      }

      .heartbeat-label.stale {
        color: var(--py-signal-warn);
      }

      .worker-stats {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
        margin: 0;
        padding-top: 0.5rem;
        border-top: 1px solid var(--py-border-subtle);
      }

      .worker-stats dt {
        font-size: 0.65rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--py-text-muted);
      }

      .worker-stats dd {
        margin: 0.14rem 0 0;
        font-family: var(--py-font-mono);
        font-size: 0.76rem;
        font-variant-numeric: tabular-nums;
        color: var(--py-text-secondary);
      }

      .worker-stats dd.stat-strong {
        color: var(--py-text-primary);
        font-weight: 600;
      }

      .worker-empty {
        padding: 0.9rem 1rem;
        border-radius: var(--py-radius-sm);
        border: 1px dashed var(--py-border-strong);
        background-color: var(--py-bg-canvas);
        color: var(--py-text-secondary);
        font-size: 0.8rem;
      }
    `,
  ],
})
export class WorkerStripComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly nowMs = signal(Date.now());

  readonly workers = input.required<readonly ActiveWorker[]>();
  readonly clockNowMs = input<number | null>(null);

  constructor() {
    // Tick a local signal while visible so Zoneless + OnPush re-evaluates staleness when polling stalls.
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        this.nowMs.set(Date.now());
      }
    }, HEARTBEAT_CLOCK_TICK_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  isHeartbeatStale(lastBeatAt: string): boolean {
    const parsed = Date.parse(lastBeatAt);
    if (Number.isNaN(parsed)) {
      return false;
    }
    const referenceNow = this.clockNowMs() ?? this.nowMs();
    return referenceNow - parsed > HEARTBEAT_STALE_THRESHOLD_MS;
  }

  formatTime(iso: string): string {
    return formatClockTime(iso);
  }
}
