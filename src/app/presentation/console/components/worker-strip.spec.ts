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
    const nowIso = new Date().toISOString();
    const staleIso = new Date(Date.now() - 30_000).toISOString();
    const workers: ActiveWorker[] = [
      {
        hostname: 'delivery-worker-1',
        startedAt: nowIso,
        lastBeatAt: nowIso,
        processedCount: 18,
      },
      {
        hostname: 'delivery-worker-2',
        startedAt: staleIso,
        lastBeatAt: staleIso,
        processedCount: 9,
      },
    ];

    const fixture = TestBed.createComponent(WorkerStripComponent);
    fixture.componentRef.setInput('workers', workers);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('2 active replicas');
    expect(element.textContent).toContain('delivery-worker-1');
    expect(element.textContent).toContain('HEALTHY');
    expect(element.textContent).toContain('delivery-worker-2');
    expect(element.textContent).toContain('STALE');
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
