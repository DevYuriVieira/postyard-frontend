import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { MESSAGE_STATUSES, MessageStatus } from '@domain/models/message.model';

export interface StatusTab {
  readonly id: string;
  readonly label: string;
  readonly value: MessageStatus | null;
}

export const STATUS_TABS: readonly StatusTab[] = [
  { id: 'py-tab-all', label: 'All', value: null },
  ...MESSAGE_STATUSES.map((status) => ({
    id: `py-tab-${status.toLowerCase()}`,
    label: status.replace('_', ' '),
    value: status,
  })),
];

@Component({
  selector: 'py-status-filter-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filter-tabs" role="tablist" aria-label="Filter messages by status">
      @for (tab of statusTabs; track tab.id; let idx = $index) {
        <button
          #tabButton
          type="button"
          role="tab"
          class="filter-tab"
          [id]="tab.id"
          [class.active]="activeFilter() === tab.value"
          [attr.aria-selected]="activeFilter() === tab.value"
          [attr.tabindex]="activeFilter() === tab.value ? 0 : -1"
          [attr.aria-controls]="controlsId()"
          (click)="filterChange.emit(tab.value)"
          (keydown)="onTabKeydown($event, idx)"
        >
          {{ tab.label }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      .filter-tabs {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 0.2rem;
        padding: 0.2rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-subtle);
        border: 1px solid var(--py-border-subtle);
      }
      .filter-tab {
        padding: 0.28rem 0.6rem;
        border-radius: 4px;
        background-color: transparent;
        border: 1px solid transparent;
        color: var(--py-text-secondary);
        font-family: var(--py-font-mono);
        font-size: 0.68rem;
        font-weight: 500;
        cursor: pointer;
      }
      .filter-tab:hover:not(.active) {
        color: var(--py-text-primary);
      }
      .filter-tab.active {
        background-color: var(--py-bg-surface);
        border-color: var(--py-border-subtle);
        color: var(--py-text-primary);
        font-weight: 600;
      }
    `,
  ],
})
export class StatusFilterTabsComponent {
  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabButton');

  readonly activeFilter = input<MessageStatus | null>(null);
  readonly controlsId = input('py-ledger-tabpanel');
  readonly filterChange = output<MessageStatus | null>();

  readonly statusTabs = STATUS_TABS;

  onTabKeydown(event: KeyboardEvent, currentIndex: number): void {
    const total = this.statusTabs.length;
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % total;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    this.filterChange.emit(this.statusTabs[nextIndex].value);
    this.tabButtons()[nextIndex]?.nativeElement.focus();
  }
}
