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
      subject: '  Outbox Smoke Test  ',
      body: '  Testing SMTP pipeline  ',
      idempotencyKey: '  idem-test-01  ',
      batchCount: 30,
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

  it('normalizes whitespace-only Idempotency-Key to null on single dispatch', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;
    const emitted: DispatchMessagePayload[] = [];
    component.dispatchSingle.subscribe((payload) => emitted.push(payload));

    component.form.controls.idempotencyKey.setValue('   ');
    component.onDispatchSingle();

    expect(emitted).toHaveLength(1);
    expect(emitted[0].idempotencyKey).toBeNull();
  });

  it('blocks dispatch and sets aria-invalid when recipient email is invalid', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;
    const emitted: DispatchMessagePayload[] = [];
    component.dispatchSingle.subscribe((payload) => emitted.push(payload));

    component.form.controls.recipient.setValue('not-an-email');
    component.onDispatchSingle();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('#py-recipient');
    expect(emitted).toHaveLength(0);
    expect(component.showError('recipient')).toBe(true);
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe('py-recipient-error');
  });

  it('enforces exact boundary value limits for subject (180), idempotencyKey (128), and body', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;

    component.form.controls.subject.setValue('a'.repeat(180));
    component.form.controls.idempotencyKey.setValue('k'.repeat(128));
    expect(component.form.valid).toBe(true);

    component.form.controls.subject.setValue('a'.repeat(181));
    expect(component.form.controls.subject.invalid).toBe(true);

    component.form.controls.subject.setValue('Valid');
    component.form.controls.idempotencyKey.setValue('k'.repeat(129));
    expect(component.form.controls.idempotencyKey.invalid).toBe(true);

    component.form.controls.idempotencyKey.setValue('');
    component.form.controls.body.setValue('');
    expect(component.form.controls.body.invalid).toBe(true);
  });

  it('generates and clears a py-prefixed idempotency key via inline buttons', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const generateButton = element.querySelector<HTMLButtonElement>('.btn-inline');
    generateButton?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.idempotencyKey.value).toMatch(/^py-/);

    const inlineButtons = element.querySelectorAll<HTMLButtonElement>('.btn-inline');
    expect(inlineButtons).toHaveLength(2);
    inlineButtons[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.idempotencyKey.value).toBe('');
    expect(element.querySelectorAll('.btn-inline')).toHaveLength(1);
  });

  it('wires aria-invalid and aria-describedby across subject, body, and idempotencyKey errors', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;

    component.form.controls.subject.setValue('');
    component.form.controls.body.setValue('');
    component.form.controls.idempotencyKey.setValue('k'.repeat(129));
    component.onDispatchSingle();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#py-subject')?.getAttribute('aria-describedby')).toBe(
      'py-subject-error',
    );
    expect(element.querySelector('#py-body')?.getAttribute('aria-describedby')).toBe(
      'py-body-error',
    );
    expect(element.querySelector('#py-idempotency')?.getAttribute('aria-describedby')).toBe(
      'py-idempotency-error',
    );
  });

  it('emits configurable 1..100 batch payload and blocks invalid batch size without blocking single dispatch', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    const component = fixture.componentInstance;
    const batches: BatchPayload[] = [];
    const singles: DispatchMessagePayload[] = [];
    component.dispatchBatch.subscribe((payload) => batches.push(payload));
    component.dispatchSingle.subscribe((payload) => singles.push(payload));

    component.form.controls.batchCount.setValue(45);
    fixture.detectChanges();
    const batchButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.btn-batch',
    );
    expect(batchButton?.textContent?.trim()).toBe('Dispatch 45-Email Batch');
    batchButton?.click();
    expect(batches).toHaveLength(1);
    expect(batches[0].count).toBe(45);

    component.form.controls.batchCount.setValue(101);
    component.onDispatchBatch();
    fixture.detectChanges();
    expect(batches).toHaveLength(1);
    expect(component.showError('batchCount')).toBe(true);
    expect(component.displayBatchCount()).toBe(30);

    component.onDispatchSingle();
    expect(singles).toHaveLength(1);
  });

  it('disables submit and batch controls while isSubmitting is true', () => {
    const fixture = TestBed.createComponent(ComposeFormComponent);
    fixture.componentRef.setInput('isSubmitting', true);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector<HTMLButtonElement>('.btn-primary')?.disabled).toBe(true);
    expect(element.querySelector<HTMLButtonElement>('.btn-batch')?.disabled).toBe(true);
    expect(element.querySelector<HTMLButtonElement>('.btn-primary')?.textContent?.trim()).toBe(
      'Queueing...',
    );
  });
});
