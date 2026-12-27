import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BatchPayload, DispatchMessagePayload } from '@domain/models/message.model';

const BATCH_DISPATCH_COUNT = 30;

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
            ACID Outbox commit to PostgreSQL 17 -&gt; Redis Stream fan-out
          </p>
        </div>
        <button
          type="button"
          class="btn-batch"
          [disabled]="isSubmitting()"
          (click)="onDispatchBatch()"
        >
          Dispatch 30-Email Batch
        </button>
      </div>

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
                Enter a valid email address (max 255 characters).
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
        padding: 1.2rem 1.25rem;
        border-radius: var(--py-radius-md);
        background-color: var(--py-bg-surface);
        border: 1px solid var(--py-border-subtle);
      }
      .compose-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .compose-title {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--py-text-primary);
      }
      .compose-subtitle {
        margin: 0.2rem 0 0;
        font-size: 0.78rem;
        color: var(--py-text-secondary);
      }
      form {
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
        gap: 0.35rem;
      }
      .field-group label {
        font-size: 0.76rem;
        font-weight: 600;
        color: var(--py-text-secondary);
      }
      .optional-tag {
        font-weight: 400;
        color: var(--py-text-muted);
      }
      input[type='email'],
      input[type='text'],
      textarea {
        width: 100%;
        padding: 0.55rem 0.75rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-canvas);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-primary);
        font-family: var(--py-font-sans);
        font-size: 0.84rem;
        transition: border-color 140ms ease;
      }
      input[type='email']:focus,
      input[type='text']:focus,
      textarea:focus {
        border-color: var(--py-accent);
      }
      textarea {
        resize: vertical;
        min-height: 4.5rem;
      }
      .input-with-action {
        display: flex;
        gap: 0.45rem;
      }
      .btn-inline {
        padding: 0 0.75rem;
        border-radius: var(--py-radius-sm);
        background-color: var(--py-bg-elevated);
        border: 1px solid var(--py-border-strong);
        color: var(--py-text-secondary);
        font-size: 0.76rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      .btn-inline:hover {
        color: var(--py-text-primary);
        border-color: var(--py-accent);
      }
      .field-error {
        font-size: 0.74rem;
        color: #fca5a5;
      }
      .form-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.9rem;
        padding-top: 0.35rem;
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
        accent-color: var(--py-status-retry);
      }
      .toggle-control strong {
        display: block;
        color: var(--py-text-primary);
        font-weight: 600;
      }
      .toggle-control small {
        display: block;
        font-size: 0.72rem;
        color: var(--py-text-muted);
      }
      .btn-primary,
      .btn-batch {
        padding: 0.55rem 1rem;
        border-radius: var(--py-radius-sm);
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 140ms ease, background-color 140ms ease;
      }
      .btn-primary {
        border: 1px solid var(--py-accent);
        background-color: var(--py-accent-strong);
        color: #ffffff;
      }
      .btn-primary:hover:not(:disabled) {
        background-color: var(--py-accent);
        color: #0b1120;
      }
      .btn-batch {
        border: 1px solid rgba(167, 139, 250, 0.45);
        background-color: rgba(167, 139, 250, 0.14);
        color: #c4b5fd;
      }
      .btn-batch:hover:not(:disabled) {
        background-color: rgba(167, 139, 250, 0.24);
      }
      .btn-primary:disabled,
      .btn-batch:disabled {
        opacity: 0.55;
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
    recipient: ['ops@postyard.dev', [Validators.required, Validators.email, Validators.maxLength(255)]],
    subject: ['Postyard Delivery Verification', [Validators.required, Validators.maxLength(180)]],
    body: [
      'Asynchronous SMTP delivery dispatched via Transactional Outbox and Redis Streams.',
      [Validators.required, Validators.maxLength(10000)],
    ],
    idempotencyKey: ['', [Validators.maxLength(128)]],
    simulateFailure: [false],
  });

  showError(controlName: 'recipient' | 'subject' | 'body' | 'idempotencyKey'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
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
    if (this.form.invalid) {
      this.form.markAllAsTouched();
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
      count: BATCH_DISPATCH_COUNT,
      simulateFailure: raw.simulateFailure,
    });
  }
}
