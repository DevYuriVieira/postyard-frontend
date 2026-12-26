import { TestBed } from '@angular/core/testing';
import { QueueMetrics } from '@domain/models/worker.model';
import { QueueMetricsComponent, resolveDefaultMailpitUrl } from './queue-metrics';

const SAMPLE_METRICS: QueueMetrics = {
  queuedCount: 4,
  processingCount: 2,
  retryScheduledCount: 3,
  sentCount: 25,
  deadLetterCount: 1,
  jobsStreamLength: 4,
  retryQueueSize: 3,
  dlqStreamLength: 1,
};

describe('QueueMetricsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QueueMetricsComponent],
    }).compileComponents();
  });

  it('computes pending count from queued + processing and highlights dead letters', () => {
    const fixture = TestBed.createComponent(QueueMetricsComponent);
    fixture.componentRef.setInput('metrics', SAMPLE_METRICS);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.pendingCount()).toBe(6);
    expect(element.textContent).toContain('4 queued · 2 active · stream 4');
    expect(element.textContent).toContain('25');
    expect(element.querySelector('.kpi-dlq.has-alert')).toBeTruthy();

    fixture.componentRef.setInput('metrics', { ...SAMPLE_METRICS, deadLetterCount: 0 });
    fixture.detectChanges();
    expect(element.querySelector('.kpi-dlq.has-alert')).toBeNull();
  });

  it('derives Mailpit URL dynamically from hostname and honors custom override input', () => {
    expect(resolveDefaultMailpitUrl('127.0.0.1')).toBe('http://127.0.0.1:8025');
    expect(resolveDefaultMailpitUrl('postyard.internal')).toBe('http://postyard.internal:8025');

    const fixture = TestBed.createComponent(QueueMetricsComponent);
    fixture.componentRef.setInput('metrics', SAMPLE_METRICS);
    fixture.componentRef.setInput('mailpitUrl', 'http://mailpit.local:8025');
    fixture.detectChanges();

    const mailpitLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.mailpit-link',
    );
    expect(mailpitLink?.getAttribute('href')).toBe('http://mailpit.local:8025');
  });
});
