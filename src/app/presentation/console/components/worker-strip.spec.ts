import { TestBed } from '@angular/core/testing';
import { ActiveWorker } from '@domain/models/worker.model';
import { WorkerStripComponent } from './worker-strip';

describe('WorkerStripComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkerStripComponent],
    }).compileComponents();
  });

  it('renders scaled worker hostnames, processed counts, and heartbeat health states', () => {
    const baseNow = Date.parse('2026-12-26T17:00:30Z');
    const workers: ActiveWorker[] = [
      {
        hostname: 'delivery-worker-1',
        startedAt: '2026-12-26T16:50:00Z',
        lastBeatAt: '2026-12-26T17:00:25Z',
        processedCount: 18,
      },
      {
        hostname: 'delivery-worker-2',
        startedAt: '2026-12-26T16:50:00Z',
        lastBeatAt: '2026-12-26T17:00:10Z',
        processedCount: 9,
      },
    ];

    const fixture = TestBed.createComponent(WorkerStripComponent);
    fixture.componentRef.setInput('workers', workers);
    fixture.componentRef.setInput('clockNowMs', baseNow);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('2 active replicas');
    expect(element.textContent).toContain('delivery-worker-1');
    expect(element.textContent).toContain('HEALTHY');
    expect(element.textContent).toContain('delivery-worker-2');
    expect(element.textContent).toContain('STALE');
  });

  it('transitions worker card from HEALTHY to STALE when zoneless clock advances past 12s', () => {
    const beatMs = Date.parse('2026-12-26T17:00:00Z');
    const fixture = TestBed.createComponent(WorkerStripComponent);
    fixture.componentRef.setInput('workers', [
      {
        hostname: 'delivery-worker-1',
        startedAt: '2026-12-26T16:50:00Z',
        lastBeatAt: '2026-12-26T17:00:00Z',
        processedCount: 5,
      },
    ]);
    fixture.componentRef.setInput('clockNowMs', beatMs + 12_000);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('1 active replica');
    expect(element.textContent).toContain('HEALTHY');

    fixture.componentRef.setInput('clockNowMs', beatMs + 12_001);
    fixture.detectChanges();
    expect(element.textContent).toContain('STALE');
  });

  it('handles invalid timestamps without throwing and formats fallback time', () => {
    const fixture = TestBed.createComponent(WorkerStripComponent);
    fixture.componentRef.setInput('workers', [
      {
        hostname: 'delivery-worker-x',
        startedAt: 'not-a-date',
        lastBeatAt: 'not-a-date',
        processedCount: 0,
      },
    ]);
    fixture.detectChanges();

    expect(fixture.componentInstance.isHeartbeatStale('not-a-date')).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('--:--:--');
  });

  it('shows empty guidance when no worker heartbeats are active', () => {
    const fixture = TestBed.createComponent(WorkerStripComponent);
    fixture.componentRef.setInput('workers', []);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('0 active replicas');
    expect(element.textContent).toContain('--scale delivery-worker=3');
  });
});
