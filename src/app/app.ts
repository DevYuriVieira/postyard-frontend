import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'py-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Global design tokens live here so the project ships zero standalone stylesheet files.
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="py-shell">
      <header class="py-topbar">
        <div class="py-brand">
          <span class="py-brand-mark" aria-hidden="true">PY</span>
          <div>
            <h1 class="py-brand-title">Postyard</h1>
            <p class="py-brand-subtitle">Dispatch &amp; Worker Observability Console</p>
          </div>
        </div>
        <span class="py-env-badge">Angular 22 · Zoneless · Edge Proxy Ready</span>
      </header>

      <main class="py-content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [
    `
      :root {
        --py-bg-canvas: #0b1120;
        --py-bg-surface: #111827;
        --py-bg-elevated: #1e293b;
        --py-border-subtle: #1f2937;
        --py-border-strong: #334155;
        --py-text-primary: #f8fafc;
        --py-text-secondary: #cbd5e1;
        --py-text-muted: #94a3b8;
        --py-accent: #38bdf8;
        --py-accent-strong: #0284c7;
        --py-status-queued: #38bdf8;
        --py-status-processing: #a78bfa;
        --py-status-retry: #f59e0b;
        --py-status-sent: #22c55e;
        --py-status-dlq: #ef4444;
        --py-radius-sm: 6px;
        --py-radius-md: 10px;
        --py-radius-lg: 14px;
        --py-font-sans: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        --py-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        min-height: 100%;
        background-color: var(--py-bg-canvas);
        color: var(--py-text-primary);
        font-family: var(--py-font-sans);
        -webkit-font-smoothing: antialiased;
      }

      a:focus-visible,
      button:focus-visible,
      input:focus-visible,
      textarea:focus-visible {
        outline: 2px solid var(--py-accent);
        outline-offset: 2px;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }

      .py-shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }

      .py-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1rem 1.5rem;
        background-color: var(--py-bg-surface);
        border-bottom: 1px solid var(--py-border-subtle);
      }

      .py-brand {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }

      .py-brand-mark {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        border-radius: var(--py-radius-sm);
        background-color: rgba(56, 189, 248, 0.14);
        border: 1px solid rgba(56, 189, 248, 0.35);
        color: var(--py-accent);
        font-family: var(--py-font-mono);
        font-size: 0.875rem;
        font-weight: 700;
      }

      .py-brand-title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        letter-spacing: -0.01em;
      }

      .py-brand-subtitle {
        margin: 0.1rem 0 0;
        font-size: 0.75rem;
        color: var(--py-text-secondary);
      }

      .py-env-badge {
        padding: 0.35rem 0.65rem;
        border-radius: 999px;
        background-color: var(--py-bg-elevated);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-secondary);
        font-family: var(--py-font-mono);
        font-size: 0.75rem;
      }

      .py-content {
        flex: 1;
        width: 100%;
        max-width: 1360px;
        margin: 0 auto;
        padding: 1.5rem;
      }
    `,
  ],
})
export class App {}
