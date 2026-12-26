import { Page, expect, test } from '@playwright/test';

interface MockMessage {
  id: string;
  correlationId: string;
  idempotencyKey: string | null;
  recipient: string;
  subject: string;
  body: string;
  simulateFailure: boolean;
  status: 'QUEUED' | 'PROCESSING' | 'RETRY_SCHEDULED' | 'SENT' | 'DEAD_LETTER';
  attemptCount: number;
  maxAttempts: number;
  workerId: string | null;
  lastError: string | null;
  nextRetryAt: string | null;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}

interface MockSseEvent {
  readonly type: string;
  readonly data: Record<string, unknown>;
}

const NOW_ISO = new Date().toISOString();

function createInitialMessages(): MockMessage[] {
  return [
    {
      id: 'msg-sent-01',
      correlationId: 'corr-sent-00001111',
      idempotencyKey: 'idem-initial-1',
      recipient: 'sre@postyard.dev',
      subject: 'Worker Scale-Out Confirmed',
      body: 'Three worker containers active.',
      simulateFailure: false,
      status: 'SENT',
      attemptCount: 1,
      maxAttempts: 3,
      workerId: 'delivery-worker-1',
      lastError: null,
      nextRetryAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      sentAt: NOW_ISO,
    },
    {
      id: 'msg-dlq-01',
      correlationId: 'corr-dlq-99998888',
      idempotencyKey: null,
      recipient: 'deadletter@postyard.dev',
      subject: 'Simulated SMTP Failure Probe',
      body: 'Exhausted retry attempts.',
      simulateFailure: true,
      status: 'DEAD_LETTER',
      attemptCount: 3,
      maxAttempts: 3,
      workerId: 'delivery-worker-2',
      lastError: 'Simulated SMTP 421 temporary failure',
      nextRetryAt: null,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
      sentAt: null,
    },
  ];
}

async function installMockEventSource(page: Page, initialEvents: readonly MockSseEvent[]): Promise<void> {
  await page.addInitScript((events: readonly MockSseEvent[]) => {
    const activeInstances: MockEventSource[] = [];

    class MockEventSource {
      readyState = 1;
      onerror: ((event: Event) => void) | null = null;
      private readonly listeners = new Map<string, Array<(event: MessageEvent<string>) => void>>();

      constructor(_url: string) {
        activeInstances.push(this);
        setTimeout(() => {
          for (const item of events) {
            this.dispatch(item.type, item.data);
          }
        }, 30);
      }

      dispatch(type: string, data: Record<string, unknown>): void {
        const payload = JSON.stringify(data);
        for (const handler of this.listeners.get(type) ?? []) {
          handler({ data: payload } as MessageEvent<string>);
        }
      }

      addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void {
        const list = this.listeners.get(type) ?? [];
        list.push(listener);
        this.listeners.set(type, list);
      }

      close(): void {
        this.readyState = 2;
      }
    }

    Object.defineProperty(window, '__emitSse', {
      value: (type: string, data: Record<string, unknown>) => {
        for (const instance of activeInstances) {
          if (instance.readyState === 1) {
            instance.dispatch(type, data);
          }
        }
      },
      writable: true,
      configurable: true,
    });

    Object.defineProperty(window, 'EventSource', {
      value: MockEventSource,
      writable: true,
      configurable: true,
    });
  }, initialEvents);
}

async function mountStatefulApiMock(
  page: Page,
  sseEvents: readonly MockSseEvent[] = [{ type: 'CONNECTED', data: { timestamp: NOW_ISO } }],
): Promise<MockMessage[]> {
  const ledger = createInitialMessages();
  const seenKeys = new Map<string, MockMessage>();

  await installMockEventSource(page, sseEvents);

  await page.route('**/api/workers', async (route) => {
    const counts = {
      queuedCount: ledger.filter((m) => m.status === 'QUEUED').length,
      processingCount: ledger.filter((m) => m.status === 'PROCESSING').length,
      retryScheduledCount: ledger.filter((m) => m.status === 'RETRY_SCHEDULED').length,
      sentCount: ledger.filter((m) => m.status === 'SENT').length,
      deadLetterCount: ledger.filter((m) => m.status === 'DEAD_LETTER').length,
    };
    const beat = new Date().toISOString();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        workers: [
          { hostname: 'delivery-worker-1', startedAt: beat, lastBeatAt: beat, processedCount: 12 },
          { hostname: 'delivery-worker-2', startedAt: beat, lastBeatAt: beat, processedCount: 9 },
          { hostname: 'delivery-worker-3', startedAt: beat, lastBeatAt: beat, processedCount: 11 },
        ],
        metrics: {
          ...counts,
          jobsStreamLength: counts.queuedCount,
          retryQueueSize: counts.retryScheduledCount,
          dlqStreamLength: counts.deadLetterCount,
        },
      }),
    });
  });

  // Register generic routes before specific /batch and /replay routes (Playwright matches LIFO).
  await page.route(/\/api\/messages\/[^/?]+$/, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.fallback();
      return;
    }
    const id = route.request().url().split('/api/messages/')[1];
    const found = ledger.find((item) => item.id === id) ?? ledger[0];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        message: found,
        attempts:
          found.status === 'DEAD_LETTER'
            ? [
                {
                  id: 'att-dlq-1',
                  attemptNumber: 1,
                  workerId: 'delivery-worker-2',
                  correlationId: found.correlationId,
                  outcome: 'FAILED',
                  errorMessage: 'Simulated SMTP 421 temporary failure',
                  durationMs: 14,
                  createdAt: NOW_ISO,
                },
              ]
            : [],
      }),
    });
  });

  await page.route('**/api/messages/batch', async (route) => {
    const payload = route.request().postDataJSON() as {
      recipient: string;
      subject: string;
      body: string;
      count: number;
      simulateFailure: boolean;
    };
    const created: MockMessage = {
      id: `msg-batch-${Date.now()}`,
      correlationId: 'corr-batch-3000',
      idempotencyKey: null,
      recipient: payload.recipient,
      subject: `${payload.subject} [1/${payload.count}]`,
      body: payload.body,
      simulateFailure: payload.simulateFailure,
      status: 'QUEUED',
      attemptCount: 0,
      maxAttempts: 3,
      workerId: null,
      lastError: null,
      nextRetryAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sentAt: null,
    };
    ledger.unshift(created);
    await route.fulfill({
      status: 202,
      contentType: 'application/json',
      body: JSON.stringify({
        correlationId: 'corr-batch-3000',
        count: payload.count,
        items: [created],
      }),
    });
  });

  await page.route('**/api/messages/*/replay', async (route) => {
    const id = route.request().url().split('/api/messages/')[1].split('/replay')[0];
    const target = ledger.find((item) => item.id === id);
    if (!target || target.status !== 'DEAD_LETTER') {
      await route.fulfill({
        status: 409,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'urn:postyard:error:invalid-replay-state',
          title: 'Invalid Replay State',
          status: 409,
          detail: 'Only DEAD_LETTER messages can be replayed.',
          instance: `/api/messages/${id}/replay`,
          correlationId: 'corr-conflict-409',
          timestamp: new Date().toISOString(),
          currentStatus: target?.status ?? null,
        }),
      });
      return;
    }

    target.status = 'QUEUED';
    target.attemptCount = 0;
    target.lastError = null;
    target.updatedAt = new Date().toISOString();

    await route.fulfill({
      status: 202,
      contentType: 'application/json',
      body: JSON.stringify(target),
    });
  });

  await page.route(/\/api\/messages(\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      const payload = route.request().postDataJSON() as {
        recipient: string;
        subject: string;
        body: string;
        simulateFailure: boolean;
      };
      const key = route.request().headers()['idempotency-key'] ?? null;

      if (key && seenKeys.has(key)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'X-Idempotency-Replayed': 'true' },
          body: JSON.stringify(seenKeys.get(key)),
        });
        return;
      }

      const created: MockMessage = {
        id: `msg-new-${ledger.length + 1}`,
        correlationId: 'corr-single-2026',
        idempotencyKey: key,
        recipient: payload.recipient,
        subject: payload.subject,
        body: payload.body,
        simulateFailure: payload.simulateFailure,
        status: 'QUEUED',
        attemptCount: 0,
        maxAttempts: 3,
        workerId: null,
        lastError: null,
        nextRetryAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sentAt: null,
      };
      ledger.unshift(created);
      if (key) {
        seenKeys.set(key, created);
      }

      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify(created),
      });
      return;
    }

    const url = new URL(route.request().url());
    const status = url.searchParams.get('status');
    const items = status ? ledger.filter((m) => m.status === status) : ledger;

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items,
        page: 0,
        size: 20,
        totalElements: items.length,
        totalPages: 1,
      }),
    });
  });

  return ledger;
}

test.describe('Postyard Console - Black-Box Acceptance (UAT)', () => {
  test('hydrates live SSE status, 3 scaled workers, KPIs, and Mailpit link', async ({ page }) => {
    await mountStatefulApiMock(page);
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Postyard' })).toBeVisible();
    await expect(page.getByText('SSE Stream: CONNECTED')).toBeVisible();
    await expect(page.getByText('3 active replicas')).toBeVisible();
    await expect(page.getByText('delivery-worker-1').first()).toBeVisible();
    await expect(page.getByText('delivery-worker-3')).toBeVisible();
    await expect(page.getByRole('link', { name: /Open Mailpit Inbox/i })).toBeVisible();
  });

  test('dispatches single email with Idempotency-Key and surfaces deduplicated replay banner', async ({
    page,
  }) => {
    await mountStatefulApiMock(page);
    await page.goto('/');

    await page.getByLabel('Recipient').fill('uat@postyard.dev');
    await page.getByRole('button', { name: 'Generate' }).click();
    await expect(page.getByLabel(/Idempotency-Key/i)).toHaveValue(/^py-/);

    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();
    await expect(page.getByRole('status')).toContainText('Email queued for uat@postyard.dev');
    await expect(page.getByRole('status')).toContainText('corr-single-2026');

    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();
    await expect(page.getByRole('status')).toContainText(
      'Idempotency-Key matched existing message (QUEUED)',
    );
  });

  test('triggers 30-email batch dispatch and updates ledger', async ({ page }) => {
    await mountStatefulApiMock(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Dispatch 30-Email Batch' }).click();
    await expect(page.getByRole('status')).toContainText('Queued 30 emails for batch delivery.');
    await expect(page.getByRole('status')).toContainText('corr-batch-3000');
  });

  test('filters DEAD LETTER tab, inspects SMTP audit trail, and replays DLQ message', async ({
    page,
  }) => {
    await mountStatefulApiMock(page);
    await page.goto('/');

    await page.getByRole('tab', { name: 'DEAD LETTER' }).click();
    await expect(page.getByText('deadletter@postyard.dev')).toBeVisible();
    await expect(page.getByText('sre@postyard.dev')).toHaveCount(0);

    await page.getByRole('button', { name: 'Audit Log' }).click();
    await expect(page.getByText('Simulated SMTP 421 temporary failure').first()).toBeVisible();
    await expect(page.getByText('14 ms')).toBeVisible();

    await page.getByRole('button', { name: 'Replay DLQ' }).click();
    await expect(page.getByRole('status')).toContainText(
      'Dead-letter message re-queued for delivery.',
    );
  });

  test('validates invalid client input and renders RFC 9457 server error alerts', async ({
    page,
  }) => {
    await mountStatefulApiMock(page);
    await page.goto('/');

    await page.getByLabel('Recipient').fill('bad-email');
    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();
    await expect(page.getByLabel('Recipient')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText(/Enter a valid email address/i)).toBeVisible();

    await page.route(/\/api\/messages$/, async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            type: 'urn:postyard:error:validation-failed',
            title: 'Validation Failed',
            status: 400,
            detail: 'One or more request fields failed validation.',
            instance: '/api/messages',
            correlationId: 'corr-rfc9457-e2e',
            timestamp: new Date().toISOString(),
            errors: { subject: 'subject rejected by server policy' },
          }),
        });
        return;
      }
      await route.fallback();
    });

    await page.getByLabel('Recipient').fill('valid@postyard.dev');
    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('400 Validation Failed:');
    await expect(alert).toContainText('corr-rfc9457-e2e');
    await expect(alert).toContainText('subject rejected by server policy');

    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(alert).toHaveCount(0);
  });

  test('applies real-time SSE transition from DEAD_LETTER replay to SENT without reload', async ({
    page,
  }) => {
    await mountStatefulApiMock(page);
    await page.goto('/');

    const row = page.locator('tbody tr', { hasText: 'deadletter@postyard.dev' });
    await expect(row).toContainText('DEAD_LETTER');

    await page.evaluate((timestamp: string) => {
      const emit = (window as unknown as { __emitSse: (t: string, d: Record<string, unknown>) => void })
        .__emitSse;
      emit('MESSAGE_QUEUED', {
        eventType: 'MESSAGE_QUEUED',
        messageId: 'msg-dlq-01',
        correlationId: 'corr-dlq-99998888',
        status: 'QUEUED',
        workerId: null,
        attemptCount: 0,
        maxAttempts: 3,
        lastError: null,
        timestamp,
      });
      emit('MESSAGE_SENT', {
        eventType: 'MESSAGE_SENT',
        messageId: 'msg-dlq-01',
        correlationId: 'corr-dlq-99998888',
        status: 'SENT',
        workerId: 'delivery-worker-3',
        attemptCount: 1,
        maxAttempts: 3,
        lastError: null,
        timestamp,
      });
    }, NOW_ISO);

    await expect(row).toContainText('SENT');
    await expect(row).toContainText('delivery-worker-3');
  });
});
