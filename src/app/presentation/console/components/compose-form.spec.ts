import { TestBed } from '@angular/core/testing';
import { BatchPayload, DispatchMessagePayload } from '@domain/models/message.model';
import { ComposeFormComponent } from './compose-form';

describe('ComposeFormComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComposeFormComponent],
    }).compileComponents();
  });

  it('emits single dispatch payload with Idempotency-Key and simulateFailure toggle', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;
    const emitted: DispatchMessagePayload[] = [];
    component.dispatchSingle.subscribe((payload) => emitted.push(payload));

    component.form.setValue({
      recipient: 'alerts@postyard.dev',
      subject: 'Outbox Smoke Test',
      body: 'Testing SMTP pipeline',
      idempotencyKey: 'idem-test-01',
      simulateFailure: true,
    });
    fixture.detectChanges();

    component.onDispatchSingle();

    expect(emitted).toEqual([
      {
        recipient: 'alerts@postyard.dev',
        subject: 'Outbox Smoke Test',
        body: 'Testing SMTP pipeline',
        idempotencyKey: 'idem-test-01',
        simulateFailure: true,
      },
    ]);
  });

  it('blocks dispatch and marks controls touched when recipient email is invalid', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;
    const emitted: DispatchMessagePayload[] = [];
    component.dispatchSingle.subscribe((payload) => emitted.push(payload));

    component.form.controls.recipient.setValue('not-an-email');
    component.onDispatchSingle();
    fixture.detectChanges();

    expect(emitted).toHaveLength(0);
    expect(component.showError('recipient')).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Enter a valid email address',
    );
  });

  it('emits a 30-email batch payload on one-click batch action', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;
    const batches: BatchPayload[] = [];
    component.dispatchBatch.subscribe((payload) => batches.push(payload));

    fixture.detectChanges();
    const batchButton = (fixture.nativeElement as HTMLElement).querySelector(
      '.btn-batch',
    ) as HTMLButtonElement;
    batchButton.click();

    expect(batches).toHaveLength(1);
    expect(batches[0].count).toBe(30);
    expect(batches[0].recipient).toBe('ops@postyard.dev');
  });
});
