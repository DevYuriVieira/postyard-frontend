import { ChangeDetectionStrategy, Component, ViewEncapsulation, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'postyard:theme';

@Component({
  selector: 'py-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Global design tokens live here so the project ships zero standalone stylesheet files.
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="py-shell">
      <header class="py-topbar">
        <div class="py-topbar-inner">
          <div class="py-brand">
            <span class="py-brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" width="15" height="15">
                <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" stroke="currentColor" stroke-width="1.75" />
                <path d="M4 6.5L12 12.75L20 6.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <div class="py-brand-copy">
              <h1 class="py-brand-title">Postyard</h1>
              <span class="py-brand-sep" aria-hidden="true">/</span>
              <p class="py-brand-subtitle">Dispatch &amp; Worker Observability Console</p>
            </div>
          </div>

          <div class="py-topbar-actions">
            <span class="py-cluster-chip">postyard_edge_net</span>
            <button
              type="button"
              class="py-theme-toggle"
              [attr.aria-pressed]="theme() === 'dark'"
              [attr.aria-label]="theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
              (click)="toggleTheme()"
            >
              @if (theme() === 'dark') {
                <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.25" stroke="currentColor" stroke-width="1.8" />
                  <path d="M12 2.5V5M12 19V21.5M4.93 4.93L6.7 6.7M17.3 17.3L19.07 19.07M2.5 12H5M19 12H21.5M4.93 19.07L6.7 17.3M17.3 6.7L19.07 4.93" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                </svg>
                <span>Light</span>
              } @else {
                <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
                  <path d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8a8.2 8.2 0 1 0 10.6 10.6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                </svg>
                <span>Dark</span>
              }
            </button>
          </div>
        </div>
      </header>

      <main class="py-content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [
    `
      :root {
        color-scheme: light;
        --py-bg-canvas: #fafafa;
        --py-bg-surface: #ffffff;
        --py-bg-subtle: #f5f5f5;
        --py-bg-hover: #f0f0f0;
        --py-border-subtle: #e5e5e5;
        --py-border-strong: #d4d4d4;
        --py-text-primary: #0a0a0a;
        --py-text-secondary: #525252;
        --py-text-muted: #666666;
        --py-ink-solid: #0a0a0a;
        --py-ink-hover: #262626;
        --py-ink-fg: #ffffff;
        --py-signal-ok: #15803d;
        --py-signal-warn: #a16207;
        --py-signal-err: #b91c1c;
        --py-radius-sm: 6px;
        --py-radius-md: 8px;
        --py-font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
        --py-font-mono: ui-monospace, 'SFMono-Regular', 'Cascadia Mono', Menlo, Consolas, monospace;
      }

      :root[data-theme='dark'] {
        color-scheme: dark;
        --py-bg-canvas: #0a0a0a;
        --py-bg-surface: #121212;
        --py-bg-subtle: #1a1a1a;
        --py-bg-hover: #242424;
        --py-border-subtle: #242424;
        --py-border-strong: #383838;
        --py-text-primary: #f5f5f5;
        --py-text-secondary: #b8b8b8;
        --py-text-muted: #9e9e9e;
        --py-ink-solid: #f5f5f5;
        --py-ink-hover: #d4d4d4;
        --py-ink-fg: #0a0a0a;
        --py-signal-ok: #4ade80;
        --py-signal-warn: #fbbf24;
        --py-signal-err: #f87171;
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
        font-size: 14px;
        line-height: 1.45;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }

      a:focus-visible,
      button:focus-visible,
      input:focus-visible,
      textarea:focus-visible {
        outline: 2px solid var(--py-ink-solid);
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

      py-console-page,
      py-queue-metrics,
      py-compose-form,
      py-worker-strip,
      py-message-table {
        display: block;
        min-width: 0;
      }

      .py-shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }

      .py-topbar {
        background-color: var(--py-bg-surface);
        border-bottom: 1px solid var(--py-border-subtle);
        position: sticky;
        top: 0;
        z-index: 20;
      }

      .py-topbar-inner {
        width: 100%;
        max-width: 1240px;
        margin: 0 auto;
        padding: 0.72rem 1.5rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }

      .py-brand {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-width: 0;
      }

      .py-brand-mark {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.85rem;
        height: 1.85rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-ink-solid);
        color: var(--py-ink-fg);
        flex-shrink: 0;
      }

      .py-brand-copy {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 0.45rem;
        min-width: 0;
      }

      .py-brand-title {
        margin: 0;
        font-size: 0.94rem;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: var(--py-text-primary);
      }

      .py-brand-sep {
        color: var(--py-border-strong);
      }

      .py-brand-subtitle {
        margin: 0;
        font-size: 0.8rem;
        color: var(--py-text-secondary);
      }

      .py-topbar-actions {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-shrink: 0;
      }

      .py-cluster-chip {
        padding: 0.24rem 0.6rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-subtle);
        border: 1px solid var(--py-border-subtle);
        color: var(--py-text-secondary);
        font-family: var(--py-font-mono);
        font-size: 0.71rem;
      }

      .py-theme-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.38rem;
        padding: 0.28rem 0.62rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
        font-family: var(--py-font-sans);
        font-size: 0.74rem;
        font-weight: 500;
        cursor: pointer;
      }

      .py-theme-toggle:hover {
        background-color: var(--py-bg-subtle);
        border-color: var(--py-ink-solid);
      }

      .py-content {
        flex: 1;
        width: 100%;
        max-width: 1240px;
        margin: 0 auto;
        padding: 1.5rem 1.5rem 3rem;
      }

      @media (max-width: 640px) {
        .py-topbar-inner,
        .py-content {
          padding-left: 1rem;
          padding-right: 1rem;
        }

        .py-brand-sep,
        .py-brand-subtitle,
        .py-cluster-chip {
          display: none;
        }
      }
    `,
  ],
})
export class App {
  readonly theme = signal<ThemeMode>(resolveInitialTheme());

  constructor() {
    applyDocumentTheme(this.theme());
  }

  toggleTheme(): void {
    const next: ThemeMode = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    applyDocumentTheme(next);
    persistTheme(next);
  }
}

function resolveInitialTheme(): ThemeMode {
  try {
    const stored = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }

  if (globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyDocumentTheme(mode: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode);
  }
}

function persistTheme(mode: ThemeMode): void {
  try {
    globalThis.localStorage?.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors in restricted browsing modes.
  }
}
