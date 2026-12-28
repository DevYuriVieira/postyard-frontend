import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BatchPayload, DispatchMessagePayload } from '@domain/models/message.model';

const DEFAULT_BATCH_COUNT = 30;
const MIN_BATCH_COUNT = 1;
const MAX_BATCH_COUNT = 100;

@Component({
  selector: 'py-compose-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="compose-card" aria-label="Email dispatch composer">
      <div class="compose-header">
        <div>
          <h2 class="compose-title">Dispatch Email</h2>
          <p class="compose-subtitle">
            ACID Outbox commit to PostgreSQL 17 &#8594; Redis Stream fan-out
          </p>
        </div>

        <div class="batch-group">
          <label for="py-batch-count" class="sr-only">Batch size (1 to 100)</label>
          <input
            id="py-batch-count"
            type="number"
            class="batch-count-input"
            [formControl]="form.controls.batchCount"
            min="1"
            max="100"
            step="1"
            title="Batch size (1..100 emails)"
            [attr.aria-invalid]="showError('batchCount')"
            [attr.aria-describedby]="showError('batchCount') ? 'py-batch-count-error' : null"
          />
          <button
            type="button"
            class="btn-batch"
            [disabled]="isSubmitting()"
            (click)="onDispatchBatch()"
          >
            Dispatch {{ displayBatchCount() }}-Email Batch
          </button>
        </div>
      </div>

      @if (showError('batchCount')) {
        <span id="py-batch-count-error" class="field-error batch-error">
          Batch size must be an integer between 1 and 100.
        </span>
      }

      <form [formGroup]="form" (ngSubmit)="onDispatchSingle()" novalidate>
        <div class="field-row">
          <div class="field-group">
            <label for="py-recipient">Recipient</label>
            <input
              id="py-recipient"
              type="email"
              formControlName="recipient"
              placeholder="ops@postyard.dev"
              autocomplete="email"
              [attr.aria-invalid]="showError('recipient')"
              [attr.aria-describedby]="showError('recipient') ? 'py-recipient-error' : null"
            />
            @if (showError('recipient')) {
              <span id="py-recipient-error" class="field-error">
                Enter a valid email address (max 245 characters).
              </span>
            }
          </div>

          <div class="field-group">
            <label for="py-idempotency">
              Idempotency-Key <span class="optional-tag">(optional)</span>
            </label>
            <div class="input-with-action">
              <input
                id="py-idempotency"
                type="text"
                formControlName="idempotencyKey"
                placeholder="order-2026-0001"
                [attr.aria-invalid]="showError('idempotencyKey')"
                [attr.aria-describedby]="showError('idempotencyKey') ? 'py-idempotency-error' : null"
              />
              <button
                type="button"
                class="btn-inline"
                title="Generate UUID key"
                (click)="generateIdempotencyKey()"
              >
                Generate
              </button>
              @if (form.controls.idempotencyKey.value.length > 0) {
                <button
                  type="button"
                  class="btn-inline"
                  title="Clear Idempotency-Key"
                  (click)="clearIdempotencyKey()"
                >
                  Clear
                </button>
              }
            </div>
            @if (showError('idempotencyKey')) {
              <span id="py-idempotency-error" class="field-error">
                Idempotency-Key must not exceed 128 characters.
              </span>
            }
          </div>
        </div>

        <div class="field-group">
          <label for="py-subject">Subject</label>
          <input
            id="py-subject"
            type="text"
            formControlName="subject"
            placeholder="Release notification: worker scale-out verified"
            [attr.aria-invalid]="showError('subject')"
            [attr.aria-describedby]="showError('subject') ? 'py-subject-error' : null"
          />
          @if (showError('subject')) {
            <span id="py-subject-error" class="field-error">
              Subject is required (max 180 characters).
            </span>
          }
        </div>

        <div class="field-group">
          <label for="py-body">Body</label>
          <textarea
            id="py-body"
            rows="3"
            formControlName="body"
            placeholder="Enter the email payload to dispatch through Mailpit SMTP..."
            [attr.aria-invalid]="showError('body')"
            [attr.aria-describedby]="showError('body') ? 'py-body-error' : null"
          ></textarea>
          @if (showError('body')) {
            <span id="py-body-error" class="field-error">
              Message body is required (max 10,000 characters).
            </span>
          }
        </div>

        <div class="form-footer">
          <label class="toggle-control">
            <input type="checkbox" formControlName="simulateFailure" />
            <span>
              <strong>Simulate SMTP failure</strong>
              <small>Forces Full-Jitter backoff retries until DEAD_LETTER</small>
            </span>
          </label>

          <button type="submit" class="btn-primary" [disabled]="isSubmitting()">
            {{ isSubmitting() ? 'Queueing...' : 'Dispatch Single Email' }}
          </button>
        </div>
      </form>
    </section>
  `,
  styles: [
    `
      .compose-card {
        height: 100%;
        display: flex;
        flex-direction: column;
        padding: 1.15rem 1.25rem;
        border-radius: var(--py-radius-md);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
      }
      .compose-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .compose-title {
        margin: 0;
        font-size: 0.92rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: var(--py-text-primary);
      }
      .compose-subtitle {
        margin: 0.18rem 0 0;
        font-size: 0.76rem;
        color: var(--py-text-secondary);
      }
      .batch-group {
        display: inline-flex;
        align-items: stretch;
        gap: 0;
      }
      .batch-count-input {
        width: 3.6rem;
        padding: 0.38rem 0.45rem;
        border-radius: var(--py-radius-sm) 0 0 var(--py-radius-sm);
        background-color: var(--py-bg-subtle);
        border: 1px solid var(--py-border-strong);
        border-right: none;
        color: var(--py-text-primary);
        font-family: var(--py-font-mono);
        font-size: 0.78rem;
        font-variant-numeric: tabular-nums;
        text-align: center;
      }
      .batch-error {
        display: block;
        margin: -0.55rem 0 0.75rem;
      }
      form {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
      }
      .field-row {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
      }
      .field-group {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }
      .field-group label {
        font-size: 0.75rem;
        font-weight: 500;
        color: var(--py-text-primary);
      }
      .optional-tag {
        font-weight: 400;
        color: var(--py-text-muted);
      }
      input[type='email'],
      input[type='text'],
      textarea {
        width: 100%;
        padding: 0.5rem 0.7rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
        font-family: var(--py-font-sans);
        font-size: 0.83rem;
        transition: border-color 120ms ease;
      }
      input[type='email']::placeholder,
      input[type='text']::placeholder,
      textarea::placeholder {
        color: var(--py-text-muted);
      }
      input[type='email']:focus,
      input[type='text']:focus,
      input[type='number']:focus,
      textarea:focus {
        border-color: var(--py-ink-solid);
      }
      textarea {
        resize: vertical;
        min-height: 4.5rem;
      }
      .input-with-action {
        display: flex;
        gap: 0.4rem;
      }
      .btn-inline {
        padding: 0 0.68rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
        font-size: 0.74rem;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
      }
      .btn-inline:hover {
        background-color: var(--py-bg-subtle);
        border-color: var(--py-ink-solid);
      }
      .field-error {
        font-size: 0.73rem;
        font-weight: 500;
        color: var(--py-signal-err);
      }
      .form-footer {
        margin-top: auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.85rem;
        padding-top: 0.75rem;
        border-top: 1px solid var(--py-border-subtle);
      }
      .toggle-control {
        display: inline-flex;
        align-items: flex-start;
        gap: 0.55rem;
        cursor: pointer;
        color: var(--py-text-secondary);
        font-size: 0.8rem;
      }
      .toggle-control input {
        margin-top: 0.2rem;
        accent-color: var(--py-ink-solid);
      }
      .toggle-control strong {
        display: block;
        color: var(--py-text-primary);
        font-weight: 500;
      }
      .toggle-control small {
        display: block;
        font-size: 0.72rem;
        color: var(--py-text-muted);
      }
      .btn-primary,
      .btn-batch {
        padding: 0.46rem 0.9rem;
        border-radius: var(--py-radius-sm);
        font-size: 0.79rem;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      .btn-primary {
        border: 1px solid var(--py-ink-solid);
        background-color: var(--py-ink-solid);
        color: var(--py-ink-fg);
      }
      .btn-primary:hover:not(:disabled) {
        background-color: var(--py-ink-hover);
      }
      .btn-batch {
        border-radius: 0 var(--py-radius-sm) var(--py-radius-sm) 0;
        border: 1px solid var(--py-border-strong);
        background-color: var(--py-bg-surface);
        color: var(--py-text-primary);
      }
      .btn-batch:hover:not(:disabled) {
        background-color: var(--py-bg-subtle);
        border-color: var(--py-ink-solid);
      }
      .btn-primary:disabled,
      .btn-batch:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      @media (max-width: 720px) {
        .field-row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ComposeFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly isSubmitting = input(false);
  readonly dispatchSingle = output<DispatchMessagePayload>();
  readonly dispatchBatch = output<BatchPayload>();

  readonly form = this.fb.group({
    recipient: ['ops@postyard.dev', [Validators.required, Validators.email, Validators.maxLength(245)]],
    subject: ['Postyard Delivery Verification', [Validators.required, Validators.maxLength(180)]],
    body: [
      'Asynchronous SMTP delivery dispatched via Transactional Outbox and Redis Streams.',
      [Validators.required, Validators.maxLength(10000)],
    ],
    idempotencyKey: ['', [Validators.maxLength(128)]],
    batchCount: [
      DEFAULT_BATCH_COUNT,
      [Validators.required, Validators.min(MIN_BATCH_COUNT), Validators.max(MAX_BATCH_COUNT), Validators.pattern(/^\d+$/)],
    ],
    simulateFailure: [false],
  });

  showError(controlName: 'recipient' | 'subject' | 'body' | 'idempotencyKey' | 'batchCount'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  displayBatchCount(): number {
    const raw = Number(this.form.controls.batchCount.value);
    return Number.isInteger(raw) && raw >= MIN_BATCH_COUNT && raw <= MAX_BATCH_COUNT
      ? raw
      : DEFAULT_BATCH_COUNT;
  }

  generateIdempotencyKey(): void {
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `py-${crypto.randomUUID()}`
        : `py-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
    this.form.controls.idempotencyKey.setValue(key);
  }

  clearIdempotencyKey(): void {
    this.form.controls.idempotencyKey.setValue('');
  }

  onDispatchSingle(): void {
    const singleInvalid =
      this.form.controls.recipient.invalid ||
      this.form.controls.subject.invalid ||
      this.form.controls.body.invalid ||
      this.form.controls.idempotencyKey.invalid;
    if (singleInvalid) {
      this.form.controls.recipient.markAsTouched();
      this.form.controls.subject.markAsTouched();
      this.form.controls.body.markAsTouched();
      this.form.controls.idempotencyKey.markAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const trimmedKey = raw.idempotencyKey.trim();

    this.dispatchSingle.emit({
      recipient: raw.recipient.trim(),
      subject: raw.subject.trim(),
      body: raw.body.trim(),
      simulateFailure: raw.simulateFailure,
      idempotencyKey: trimmedKey.length > 0 ? trimmedKey : null,
    });
  }

  onDispatchBatch(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.dispatchBatch.emit({
      recipient: raw.recipient.trim(),
      subject: raw.subject.trim(),
      body: raw.body.trim(),
      count: Number(raw.batchCount),
      simulateFailure: raw.simulateFailure,
    });
  }
}
