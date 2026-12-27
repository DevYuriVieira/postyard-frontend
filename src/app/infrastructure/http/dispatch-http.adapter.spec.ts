import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Message, ProblemDetailError } from '@domain/models/message.model';
import { DispatchHttpAdapter } from './dispatch-http.adapter';

const SAMPLE_MESSAGE: Message = {
  id: 'a7b4f1b2-3e2f-4e64-9a4a-40e0e741f001',
  correlationId: 'corr-abc-123',
  idempotencyKey: 'idem-key-1',
  recipient: 'dev@postyard.dev',
  subject: 'Deploy Alert',
  body: 'Worker fleet healthy',
  simulateFailure: false,
  status: 'QUEUED',
  attemptCount: 0,
  maxAttempts: 3,
  workerId: null,
  lastError: null,
  nextRetryAt: null,
  createdAt: '2026-12-26T17:00:00Z',
  updatedAt: '2026-12-26T17:00:00Z',
  sentAt: null,
};

describe('DispatchHttpAdapter', () => {
  let adapter: DispatchHttpAdapter;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), DispatchHttpAdapter],
    });
    adapter = TestBed.inject(DispatchHttpAdapter);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('sends Idempotency-Key header and detects X-Idempotency-Replayed responses', async () => {
    const resultPromise = firstValueFrom(
      adapter.dispatchMessage({
        recipient: 'dev@postyard.dev',
        subject: 'Deploy Alert',
        body: 'Worker fleet healthy',
        simulateFailure: false,
        idempotencyKey: '  idem-key-1  ',
      }),
    );

    const req = httpMock.expectOne('/api/messages');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('idem-key-1');
    req.flush(SAMPLE_MESSAGE, {
      status: 200,
      statusText: 'OK',
      headers: { 'X-Idempotency-Replayed': 'true' },
    });

    const result = await resultPromise;
    expect(result.deduplicated).toBe(true);
    expect(result.message.id).toBe(SAMPLE_MESSAGE.id);
  });

  it('omits Idempotency-Key when blank and marks 202 responses as non-deduplicated', async () => {
    const resultPromise = firstValueFrom(
      adapter.dispatchMessage({
        recipient: 'dev@postyard.dev',
        subject: 'Fresh Dispatch',
        body: 'Body',
        simulateFailure: true,
        idempotencyKey: '   ',
      }),
    );

    const req = httpMock.expectOne('/api/messages');
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush(SAMPLE_MESSAGE, { status: 202, statusText: 'Accepted' });

    const result = await resultPromise;
    expect(result.deduplicated).toBe(false);
  });

  it('lists messages with status filter/pagination and supports empty default query', async () => {
    const filteredPromise = firstValueFrom(
      adapter.listMessages({ status: 'DEAD_LETTER', page: 1, size: 10 }),
    );
    const filteredReq = httpMock.expectOne('/api/messages?status=DEAD_LETTER&page=1&size=10');
    expect(filteredReq.request.method).toBe('GET');
    filteredReq.flush({ items: [SAMPLE_MESSAGE], page: 1, size: 10, totalElements: 11, totalPages: 2 });
    expect((await filteredPromise).totalElements).toBe(11);

    const defaultPromise = firstValueFrom(adapter.listMessages());
    const defaultReq = httpMock.expectOne('/api/messages');
    defaultReq.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    expect((await defaultPromise).items).toEqual([]);
  });

  it('fetches message detail with URL-encoded id and maps 404 ProblemDetail', async () => {
    const detailPromise = firstValueFrom(adapter.getMessageDetail('id/with space'));
    const req = httpMock.expectOne('/api/messages/id%2Fwith%20space');
    expect(req.request.method).toBe('GET');
    req.flush({ message: SAMPLE_MESSAGE, attempts: [] });
    expect((await detailPromise).message.id).toBe(SAMPLE_MESSAGE.id);

    const notFoundPromise = firstValueFrom(adapter.getMessageDetail('missing-id')).then(
      () => {
        throw new Error('Expected 404');
      },
      (err: unknown) => err as ProblemDetailError,
    );
    httpMock.expectOne('/api/messages/missing-id').flush(
      {
        type: 'urn:postyard:error:message-not-found',
        title: 'Message Not Found',
        status: 404,
        detail: 'Message missing-id was not found.',
      },
      { status: 404, statusText: 'Not Found' },
    );
    expect((await notFoundPromise).status).toBe(404);
  });

  it('dispatches batch payloads and fetches cluster state', async () => {
    const batchPromise = firstValueFrom(
      adapter.dispatchBatch({
        recipient: 'ops@postyard.dev',
        subject: 'Load Test',
        body: 'Batch email',
        count: 30,
        simulateFailure: false,
      }),
    );

    const batchReq = httpMock.expectOne('/api/messages/batch');
    expect(batchReq.request.method).toBe('POST');
    expect(batchReq.request.body.count).toBe(30);
    batchReq.flush({ correlationId: 'corr-batch', count: 30, items: [SAMPLE_MESSAGE] });
    expect((await batchPromise).count).toBe(30);

    const clusterPromise = firstValueFrom(adapter.getClusterState());
    const clusterReq = httpMock.expectOne('/api/workers');
    expect(clusterReq.request.method).toBe('GET');
    clusterReq.flush({
      workers: [],
      metrics: {
        queuedCount: 30,
        processingCount: 0,
        retryScheduledCount: 0,
        sentCount: 0,
        deadLetterCount: 0,
        jobsStreamLength: 30,
        retryQueueSize: 0,
        dlqStreamLength: 0,
      },
    });
    expect((await clusterPromise).metrics.queuedCount).toBe(30);
  });

  it('maps RFC 9457 ProblemDetail validation errors preserving field errors and correlationId', async () => {
    const failedPromise = firstValueFrom(
      adapter.dispatchMessage({
        recipient: 'invalid',
        subject: '',
        body: '',
        simulateFailure: false,
      }),
    ).then(
      () => {
        throw new Error('Expected validation request to fail');
      },
      (err: unknown) => err as ProblemDetailError,
    );

    httpMock.expectOne('/api/messages').flush(
      {
        type: 'urn:postyard:error:validation-failed',
        title: 'Validation Failed',
        status: 400,
        detail: 'One or more request fields failed validation.',
        instance: '/api/messages',
        correlationId: 'corr-val-400',
        timestamp: '2026-12-26T17:05:00Z',
        errors: { recipient: 'recipient must be a valid email address' },
      },
      { status: 400, statusText: 'Bad Request' },
    );

    const problem = await failedPromise;
    expect(problem.status).toBe(400);
    expect(problem.correlationId).toBe('corr-val-400');
    expect(problem.errors?.['recipient']).toBe('recipient must be a valid email address');
  });

  it('maps Nginx 429 rate-limit responses cleanly using X-Correlation-ID header fallback', async () => {
    const failedPromise = firstValueFrom(adapter.replayMessage('msg-99')).then(
      () => {
        throw new Error('Expected rate-limited replay request to fail');
      },
      (err: unknown) => err as ProblemDetailError,
    );

    const req = httpMock.expectOne('/api/messages/msg-99/replay');
    expect(req.request.method).toBe('POST');
    req.flush('Too Many Requests', {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'X-Correlation-ID': 'nginx-req-429' },
    });

    const problem = await failedPromise;
    expect(problem.status).toBe(429);
    expect(problem.title).toBe('Rate Limit Exceeded');
    expect(problem.correlationId).toBe('nginx-req-429');
  });
});
