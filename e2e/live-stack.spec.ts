import { expect, test } from '@playwright/test';

const MAILPIT_URL = process.env['MAILPIT_URL'] ?? 'http://127.0.0.1:8025';

test.describe('Live Containerized End-to-End Integration', () => {
  test.skip(
    process.env['PLAYWRIGHT_LIVE_STACK'] !== 'true',
    'Runs against live postyard-backend (--scale delivery-worker=3) + postyard-frontend (:8088).',
  );

  test('connects via real Nginx SSE, detects 3 scaled workers, delivers email to Mailpit, and replays DLQ', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);

    await request.delete(`${MAILPIT_URL}/api/v1/messages`).catch(() => undefined);

    await page.goto('/');
    await expect(page.getByText('SSE Stream: CONNECTED')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('3 active replicas')).toBeVisible({ timeout: 30_000 });

    const uniqueRecipient = `e2e-${Date.now()}@postyard.dev`;
    await page.getByLabel('Recipient').fill(uniqueRecipient);
    await page.getByRole('button', { name: 'Generate' }).click();
    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();

    await expect(page.getByRole('status')).toContainText(`Email queued for ${uniqueRecipient}`);

    // Idempotent duplicate click with the same generated key must deduplicate (200 OK).
    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();
    await expect(page.getByRole('status')).toContainText('Idempotency-Key matched existing message');

    const sentRow = page.locator('tbody tr', { hasText: uniqueRecipient });
    await expect(sentRow).toContainText('SENT', { timeout: 25_000 });

    await sentRow.getByRole('button', { name: 'Audit Log' }).click();
    await expect(page.locator('.audit-drawer')).toContainText('#1');
    await expect(page.locator('.audit-drawer')).toContainText('SENT');

    const mailpitResp = await request.get(`${MAILPIT_URL}/api/v1/messages?limit=10`);
    expect(mailpitResp.status()).toBe(200);
    const mailpitJson = (await mailpitResp.json()) as { total: number };
    expect(mailpitJson.total).toBeGreaterThanOrEqual(1);

    // Dispatch a simulated failure email and confirm DEAD_LETTER -> Replay DLQ flow.
    const dlqRecipient = `dlq-${Date.now()}@postyard.dev`;
    await page.getByLabel('Recipient').fill(dlqRecipient);
    await page.getByLabel(/Idempotency-Key/i).fill('');
    await page.getByLabel(/Simulate SMTP failure/i).check();
    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();

    const dlqRow = page.locator('tbody tr', { hasText: dlqRecipient });
    await expect(dlqRow).toContainText('DEAD_LETTER', { timeout: 45_000 });

    await dlqRow.getByRole('button', { name: 'Replay DLQ' }).click();
    await expect(page.getByRole('status')).toContainText(
      'Dead-letter message re-queued for delivery.',
    );
  });
});
