import { TestBed } from '@angular/core/testing';
import { MessageStatus } from '@domain/models/message.model';
import { StatusFilterTabsComponent } from './status-filter-tabs';

describe('StatusFilterTabsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusFilterTabsComponent],
    }).compileComponents();
  });

  it('supports WAI-ARIA roving tabindex, click selection, and ignores non-navigation keys', () => {
    const fixture = TestBed.createComponent(StatusFilterTabsComponent);
    fixture.componentRef.setInput('activeFilter', 'SENT');

    const emitted: Array<MessageStatus | null> = [];
    fixture.componentInstance.filterChange.subscribe((value) => emitted.push(value));
    fixture.detectChanges();

    const tabs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.filter-tab',
    );
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');
    expect(tabs[4].getAttribute('tabindex')).toBe('0');
    expect(tabs[0].getAttribute('tabindex')).toBe('-1');

    tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(emitted).toEqual([]);

    tabs[2].click();
    expect(emitted).toEqual(['PROCESSING']);
  });
});
