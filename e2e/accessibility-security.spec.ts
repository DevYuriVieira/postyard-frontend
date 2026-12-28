import AxeBuilder from '@axe-core/playwright';
import { Page, expect, test } from '@playwright/test';

const NOW_ISO = new Date().toISOString();

async function mountBaselineMocks(page: Page): Promise<void> {
  await page.route('**/api/events', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream; charset=utf-8',
      body: `event: CONNECTED\ndata: ${JSON.stringify({ timestamp: NOW_ISO })}\n\n`,
    });
  });

  await page.route('**/api/workers', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        workers: [
          {
            hostname: 'delivery-worker-1',
            startedAt: NOW_ISO,
            lastBeatAt: NOW_ISO,
            processedCount: 4,
          },
        ],
        metrics: {
          queuedCount: 1,
          processingCount: 0,
          retryScheduledCount: 0,
          sentCount: 4,
          deadLetterCount: 1,
          jobsStreamLength: 1,
          retryQueueSize: 0,
          dlqStreamLength: 1,
        },
      }),
    });
  });

  const dlqMessage = {
    id: 'msg-a11y-1',
    correlationId: 'corr-a11y-123456',
    idempotencyKey: 'idem-a11y-1',
    recipient: 'a11y@postyard.dev',
    subject: 'Accessibility Verification',
    body: 'Checking WCAG 2.1 AA contrast and landmarks.',
    simulateFailure: true,
    status: 'DEAD_LETTER',
    attemptCount: 3,
    maxAttempts: 3,
    workerId: 'delivery-worker-1',
    lastError: 'Simulated SMTP 421 failure',
    nextRetryAt: null,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    sentAt: null,
  };

  await page.route(/\/api\/messages\/[^/?]+$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        message: dlqMessage,
        attempts: [
          {
            id: 'att-a11y-1',
            attemptNumber: 1,
            workerId: 'delivery-worker-1',
            correlationId: dlqMessage.correlationId,
            outcome: 'FAILED',
            errorMessage: 'Simulated SMTP 421 failure',
            durationMs: 11,
            createdAt: NOW_ISO,
          },
        ],
      }),
    });
  });

  await page.route(/\/api\/messages(\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({
        status: 400,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'urn:postyard:error:validation-failed',
          title: 'Validation Failed',
          status: 400,
          detail: 'Validation failed on recipient.',
          instance: '/api/messages',
          correlationId: 'corr-a11y-err',
          timestamp: NOW_ISO,
          errors: { recipient: 'invalid format' },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [dlqMessage],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      }),
    });
  });
}

test.describe('Non-Functional: WCAG 2.1 AA Accessibility & Edge Security', () => {
  test('has zero WCAG 2.1 AA violations on default hydrated console', async ({ page }) => {
    await mountBaselineMocks(page);
    await page.goto('/');
    await expect(page.getByText('a11y@postyard.dev')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test('has zero WCAG 2.1 AA violations with audit drawer open and RFC 9457 alert visible', async ({
    page,
  }) => {
    await mountBaselineMocks(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Audit Log' }).click();
    await expect(page.getByText('11 ms')).toBeVisible();

    await page.getByRole('button', { name: 'Dispatch Single Email' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    const lightResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(lightResults.violations).toEqual([]);

    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const darkResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(darkResults.violations).toEqual([]);
  });

  test('supports keyboard-only Tab navigation across primary console controls', async ({ page }) => {
    await mountBaselineMocks(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Refresh Snapshot' })).toBeVisible();

    const focusedTags: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Tab');
      const tag = await page.evaluate(() => document.activeElement?.tagName ?? 'NONE');
      focusedTags.push(tag);
    }

    expect(focusedTags).toContain('BUTTON');
    expect(focusedTags).toContain('A');
    expect(focusedTags).toContain('INPUT');
  });

  test('serves Nginx security, CSP, correlation, and cache headers on containerized edge', async ({
    request,
  }) => {
    test.skip(
      process.env['PLAYWRIGHT_CHECK_EDGE_HEADERS'] !== 'true',
      'Runs against containerized Nginx edge (set PLAYWRIGHT_CHECK_EDGE_HEADERS=true).',
    );

    const response = await request.get('/');
    expect(response.status()).toBe(200);
    const headers = response.headers();

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("object-src 'none'");
    expect(headers['cache-control']).toBe('no-cache');
    expect(headers['x-correlation-id']).toBeTruthy();
  });
});
