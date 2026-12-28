import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { toProblemDetailError } from './problem-detail.mapper';

describe('toProblemDetailError', () => {
  it('wraps non-HTTP Error instances and unknown primitives', () => {
    const fromError = toProblemDetailError(new Error('Stream aborted'));
    expect(fromError.type).toBe('urn:postyard:error:client');
    expect(fromError.status).toBe(0);
    expect(fromError.detail).toBe('Stream aborted');

    const fromPrimitive = toProblemDetailError('unexpected');
    expect(fromPrimitive.detail).toBe('An unexpected client error occurred.');
  });

  it('maps network failure status 0 with X-Correlation-ID header fallback', () => {
    const error = new HttpErrorResponse({
      status: 0,
      url: '/api/messages',
      headers: new HttpHeaders({ 'X-Correlation-ID': 'edge-net-0' }),
    });

    const problem = toProblemDetailError(error);
    expect(problem.type).toBe('urn:postyard:error:network');
    expect(problem.title).toBe('Service Unavailable');
    expect(problem.status).toBe(0);
    expect(problem.instance).toBe('/api/messages');
    expect(problem.correlationId).toBe('edge-net-0');
  });

  it('parses RFC 9457 validation payloads and drops non-string field error entries', () => {
    const error = new HttpErrorResponse({
      status: 400,
      url: '/api/messages',
      error: {
        type: 'urn:postyard:error:validation-failed',
        title: 'Validation Failed',
        status: 400,
        detail: 'One or more request fields failed validation.',
        instance: '/api/messages',
        correlationId: 'corr-400',
        timestamp: '2026-12-26T18:00:00Z',
        errors: {
          recipient: 'invalid email',
          ignoredNumeric: 123,
        },
      },
    });

    const problem = toProblemDetailError(error);
    expect(problem.errors).toEqual({ recipient: 'invalid email' });
    expect(problem.correlationId).toBe('corr-400');
  });

  it('parses valid currentStatus values and ignores unrecognized status strings', () => {
    const conflict = new HttpErrorResponse({
      status: 409,
      error: {
        title: 'Invalid Replay State',
        status: 409,
        detail: 'Cannot replay SENT message.',
        currentStatus: 'SENT',
        idempotencyKey: 'idem-422',
      },
    });
    expect(toProblemDetailError(conflict).currentStatus).toBe('SENT');
    expect(toProblemDetailError(conflict).idempotencyKey).toBe('idem-422');

    const invalidStatus = new HttpErrorResponse({
      status: 409,
      error: {
        title: 'Conflict',
        status: 409,
        detail: 'Unknown status',
        currentStatus: 'UNKNOWN_STATE',
        errors: {},
      },
    });
    expect(toProblemDetailError(invalidStatus).currentStatus).toBeNull();
    expect(toProblemDetailError(invalidStatus).errors).toBeNull();
  });

  it('maps gateway 502/503/504 and Nginx 429 plain responses to clear fallback titles', () => {
    for (const status of [502, 503, 504]) {
      const error = new HttpErrorResponse({ status, statusText: 'Bad Gateway', error: 'html' });
      const problem = toProblemDetailError(error);
      expect(problem.title).toBe('Gateway Unavailable');
      expect(problem.status).toBe(status);
    }

    const rateLimited = new HttpErrorResponse({
      status: 429,
      statusText: 'Too Many Requests',
      error: 'limit exceeded',
    });
    const problem429 = toProblemDetailError(rateLimited);
    expect(problem429.title).toBe('Rate Limit Exceeded');
    expect(problem429.detail).toContain('Nginx edge proxy');
  });

  it('falls back to generic HTTP status title and detail when body is absent', () => {
    const error = new HttpErrorResponse({ status: 500, statusText: '' });
    const problem = toProblemDetailError(error);
    expect(problem.type).toBe('about:blank');
    expect(problem.title).toBe('HTTP 500');
    expect(problem.detail).toBe('Request failed with HTTP status 500.');
  });
});
