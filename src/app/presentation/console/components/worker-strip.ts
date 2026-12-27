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
            Headless containers on <code>queue_net</code> polling <code>postyard:stream:jobs</code>
          </p>
        </div>
        <span class="worker-count-badge" [class.empty]="workers().length === 0">
          {{ workers().length }} {{ workers().length === 1 ? 'active replica' : 'active replicas' }}
        </span>
      </div>

      <div class="worker-grid">
        @for (worker of workers(); track worker.hostname) {
          <article class="worker-card">
            <div class="worker-top">
              <span
                class="pulse-dot"
                [class.stale]="isHeartbeatStale(worker.lastBeatAt)"
                aria-hidden="true"
              ></span>
              <span class="worker-host" [title]="worker.hostname">{{ worker.hostname }}</span>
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
            No active worker heartbeats detected. Start workers with
            <code>docker compose up --scale delivery-worker=3</code>.
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .worker-panel {
        padding: 1.1rem 1.25rem;
        border-radius: var(--py-radius-md);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
      }

      .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 0.9rem;
      }

      .panel-title {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--py-text-primary);
      }

      .panel-subtitle {
        margin: 0.2rem 0 0;
        font-size: 0.78rem;
        color: var(--py-text-secondary);
      }

      .panel-subtitle code,
      .worker-empty code {
        font-family: var(--py-font-mono);
        font-size: 0.74rem;
        color: var(--py-accent);
      }

      .worker-count-badge {
        padding: 0.3rem 0.65rem;
        border-radius: 999px;
        background-color: rgba(34, 197, 94, 0.14);
        border: 1px solid rgba(34, 197, 94, 0.35);
        color: var(--py-status-sent);
        font-family: var(--py-font-mono);
        font-size: 0.74rem;
        font-weight: 600;
        white-space: nowrap;
      }

      .worker-count-badge.empty {
        background-color: rgba(245, 158, 11, 0.12);
        border-color: rgba(245, 158, 11, 0.35);
        color: var(--py-status-retry);
      }

      .worker-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
        gap: 0.75rem;
      }

      .worker-card {
        padding: 0.85rem 0.95rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-elevated);
        border: 1px solid var(--py-border-strong);
      }

      .worker-top {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0.7rem;
      }

      .pulse-dot {
        width: 0.55rem;
        height: 0.55rem;
        border-radius: 50%;
        background-color: var(--py-status-sent);
        box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
        flex-shrink: 0;
      }

      .pulse-dot.stale {
        background-color: var(--py-status-retry);
        box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
      }

      .worker-host {
        font-family: var(--py-font-mono);
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--py-text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
      }

      .heartbeat-label {
        font-family: var(--py-font-mono);
        font-size: 0.65rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: var(--py-status-sent);
      }

      .heartbeat-label.stale {
        color: var(--py-status-retry);
      }

      .worker-stats {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
        margin: 0;
      }

      .worker-stats dt {
        font-size: 0.66rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--py-text-muted);
      }

      .worker-stats dd {
        margin: 0.15rem 0 0;
        font-family: var(--py-font-mono);
        font-size: 0.78rem;
        color: var(--py-text-secondary);
      }

      .worker-stats dd.stat-strong {
        color: var(--py-text-primary);
        font-weight: 700;
      }

      .worker-empty {
        grid-column: 1 / -1;
        padding: 0.9rem 1rem;
        border-radius: var(--py-radius-sm);
        border: 1px dashed var(--py-border-strong);
        color: var(--py-text-secondary);
        font-size: 0.82rem;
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
