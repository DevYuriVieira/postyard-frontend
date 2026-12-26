import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  EMPTY,
  Subject,
  Subscription,
  catchError,
  debounceTime,
  finalize,
  interval,
  switchMap,
} from 'rxjs';
import {
  BatchPayload,
  DispatchMessagePayload,
  Message,
  MessageDetail,
  MessageStatus,
  ProblemDetailError,
  canTransitionMonotonically,
} from '@domain/models/message.model';
import {
  ActiveWorker,
  DispatchEvent,
  EMPTY_QUEUE_METRICS,
  QueueMetrics,
  SseConnectionState,
  SseStreamPacket,
} from '@domain/models/worker.model';
import { DispatchGatewayPort, DispatchStreamPort } from '../ports/dispatch-gateway.port';

export interface ConsoleFeedback {
  readonly kind: 'success' | 'info' | 'error';
  readonly message: string;
  readonly correlationId: string | null;
  readonly problem?: ProblemDetailError;
}

interface MessageLoadRequest {
  readonly page: number;
  readonly showLoading: boolean;
}

const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_POLL_INTERVAL_MS = 5000;
const SSE_REFRESH_DEBOUNCE_MS = 150;

@Injectable({ providedIn: 'root' })
export class DispatchStore {
  private readonly gateway = inject(DispatchGatewayPort);
  private readonly stream = inject(DispatchStreamPort);
  private readonly destroyRef = inject(DestroyRef);

  private readonly messagesState = signal<readonly Message[]>([]);
  private readonly pageState = signal(0);
  private readonly pageSizeState = signal(DEFAULT_PAGE_SIZE);
  private readonly totalElementsState = signal(0);
  private readonly totalPagesState = signal(0);
  private readonly statusFilterState = signal<MessageStatus | null>(null);

  private readonly workersState = signal<readonly ActiveWorker[]>([]);
  private readonly metricsState = signal<QueueMetrics>(EMPTY_QUEUE_METRICS);
  private readonly selectedDetailState = signal<MessageDetail | null>(null);
  private readonly detailLoadingState = signal(false);

  private readonly connectionStateSignal = signal<SseConnectionState>('DISCONNECTED');
  private readonly lastHeartbeatState = signal<string | null>(null);
  private readonly clusterDegradedState = signal(false);

  private readonly isLoadingState = signal(false);
  private readonly isSubmittingState = signal(false);
  private readonly replayingIdState = signal<string | null>(null);
  private readonly feedbackState = signal<ConsoleFeedback | null>(null);

  private readonly sseRefreshTrigger$ = new Subject<{ readonly reloadMessages: boolean }>();
  private readonly messageLoad$ = new Subject<MessageLoadRequest>();
  private readonly detailLoad$ = new Subject<string>();
  private subscriptions = new Subscription();

  readonly messages = this.messagesState.asReadonly();
  readonly page = this.pageState.asReadonly();
  readonly pageSize = this.pageSizeState.asReadonly();
  readonly totalElements = this.totalElementsState.asReadonly();
  readonly totalPages = this.totalPagesState.asReadonly();
  readonly statusFilter = this.statusFilterState.asReadonly();

  readonly workers = this.workersState.asReadonly();
  readonly metrics = this.metricsState.asReadonly();
  readonly selectedMessageDetail = this.selectedDetailState.asReadonly();
  readonly isDetailLoading = this.detailLoadingState.asReadonly();

  readonly connectionState = this.connectionStateSignal.asReadonly();
  readonly lastHeartbeatAt = this.lastHeartbeatState.asReadonly();
  readonly isClusterDegraded = this.clusterDegradedState.asReadonly();

  readonly isLoading = this.isLoadingState.asReadonly();
  readonly isSubmitting = this.isSubmittingState.asReadonly();
  readonly replayingMessageId = this.replayingIdState.asReadonly();
  readonly lastFeedback = this.feedbackState.asReadonly();

  readonly filteredMessages = computed(() => {
    const filter = this.statusFilterState();
    const items = this.messagesState();
    return filter ? items.filter((item) => item.status === filter) : items;
  });

  readonly activeWorkerCount = computed(() => this.workersState().length);

  readonly pendingCount = computed(
    () => this.metricsState().queuedCount + this.metricsState().processingCount,
  );

  readonly hasDeadLetters = computed(() => this.metricsState().deadLetterCount > 0);
  readonly isConnected = computed(() => this.connectionStateSignal() === 'CONNECTED');

  constructor() {
    this.wireLoadPipelines();
    this.destroyRef.onDestroy(() => this.disconnect());
  }

  initialize(pollIntervalMs = DEFAULT_POLL_INTERVAL_MS): void {
    this.disconnect();
    this.subscriptions = new Subscription();
    this.wireLoadPipelines();
    this.connectionStateSignal.set('CONNECTING');

    this.refreshAll();

    // Coalesce bursty SSE events (e.g., 30-email batches) into single cluster/list refreshes.
    this.subscriptions.add(
      this.sseRefreshTrigger$.pipe(debounceTime(SSE_REFRESH_DEBOUNCE_MS)).subscribe((trigger) => {
        this.refreshClusterState(true);
        if (trigger.reloadMessages) {
          this.messageLoad$.next({ page: this.pageState(), showLoading: false });
        }
      }),
    );

    this.subscriptions.add(
      this.stream.connect().subscribe({
        next: (packet) => this.handleStreamPacket(packet),
        error: () => this.connectionStateSignal.set('RECONNECTING'),
      }),
    );

    if (pollIntervalMs > 0) {
      this.subscriptions.add(
        interval(pollIntervalMs).subscribe(() => this.refreshClusterState(true)),
      );
    }
  }

  disconnect(): void {
    this.subscriptions.unsubscribe();
    this.subscriptions = new Subscription();
    this.connectionStateSignal.set('DISCONNECTED');
  }

  setStatusFilter(status: MessageStatus | null): void {
    this.statusFilterState.set(status);
    this.pageState.set(0);
    this.messageLoad$.next({ page: 0, showLoading: true });
  }

  loadPage(page: number): void {
    const safePage = Math.max(0, page);
    this.pageState.set(safePage);
    this.messageLoad$.next({ page: safePage, showLoading: true });
  }

  refreshAll(): void {
    this.messageLoad$.next({ page: this.pageState(), showLoading: true });
    this.refreshClusterState(false);
  }

  refreshClusterState(silentOnError = false): void {
    const sub = this.gateway.getClusterState().subscribe({
      next: (state) => {
        this.workersState.set(state.workers);
        this.metricsState.set(state.metrics);
        this.clusterDegradedState.set(false);
        this.clearTransientNetworkError();
      },
      error: (error: unknown) => {
        this.clusterDegradedState.set(true);
        if (!silentOnError) {
          this.recordError(error, 'Failed to fetch worker cluster state.');
        }
      },
    });
    this.subscriptions.add(sub);
  }

  loadMessageDetail(id: string): void {
    this.detailLoad$.next(id);
  }

  clearSelectedDetail(): void {
    this.selectedDetailState.set(null);
  }

  dispatchMessage(payload: DispatchMessagePayload): void {
    this.isSubmittingState.set(true);
    this.feedbackState.set(null);

    const sub = this.gateway
      .dispatchMessage(payload)
      .pipe(finalize(() => this.isSubmittingState.set(false)))
      .subscribe({
        next: (result) => {
          this.upsertMessage(result.message, !result.deduplicated);
          this.refreshClusterState(true);
          this.feedbackState.set({
            kind: result.deduplicated ? 'info' : 'success',
            message: result.deduplicated
              ? `Idempotency-Key matched existing message (${result.message.status}).`
              : `Email queued for ${result.message.recipient}.`,
            correlationId: result.message.correlationId,
          });
        },
        error: (error: unknown) => this.recordError(error, 'Failed to dispatch email.'),
      });
    this.subscriptions.add(sub);
  }

  dispatchBatch(payload: BatchPayload): void {
    this.isSubmittingState.set(true);
    this.feedbackState.set(null);

    const sub = this.gateway
      .dispatchBatch(payload)
      .pipe(finalize(() => this.isSubmittingState.set(false)))
      .subscribe({
        next: (result) => {
          this.pageState.set(0);
          this.messageLoad$.next({ page: 0, showLoading: false });
          this.refreshClusterState(true);
          this.feedbackState.set({
            kind: 'success',
            message: `Queued ${result.count} emails for batch delivery.`,
            correlationId: result.correlationId,
          });
        },
        error: (error: unknown) => this.recordError(error, 'Failed to dispatch batch.'),
      });
    this.subscriptions.add(sub);
  }

  replayDeadLetter(id: string): void {
    this.replayingIdState.set(id);
    this.feedbackState.set(null);

    const sub = this.gateway
      .replayMessage(id)
      .pipe(finalize(() => this.replayingIdState.set(null)))
      .subscribe({
        next: (replayed) => {
          this.upsertMessage(replayed, false);
          if (this.selectedDetailState()?.message.id === id) {
            this.loadMessageDetail(id);
          }
          this.refreshClusterState(true);
          this.feedbackState.set({
            kind: 'success',
            message: 'Dead-letter message re-queued for delivery.',
            correlationId: replayed.correlationId,
          });
        },
        error: (error: unknown) => this.recordError(error, 'Failed to replay dead-letter message.'),
      });
    this.subscriptions.add(sub);
  }

  dismissFeedback(): void {
    this.feedbackState.set(null);
  }

  private wireLoadPipelines(): void {
    // Cancel superseded list/detail requests so rapid tab switches cannot apply stale responses.
    this.subscriptions.add(
      this.messageLoad$
        .pipe(
          switchMap(({ page, showLoading }) => {
            if (showLoading) {
              this.isLoadingState.set(true);
            }
            return this.gateway
              .listMessages({
                status: this.statusFilterState(),
                page,
                size: this.pageSizeState(),
              })
              .pipe(
                finalize(() => {
                  if (showLoading) {
                    this.isLoadingState.set(false);
                  }
                }),
                catchError((error: unknown) => {
                  this.recordError(error, 'Failed to load messages.');
                  return EMPTY;
                }),
              );
          }),
        )
        .subscribe((response) => {
          this.messagesState.set(response.items);
          this.pageState.set(response.page);
          this.pageSizeState.set(response.size);
          this.totalElementsState.set(response.totalElements);
          this.totalPagesState.set(response.totalPages);
        }),
    );

    this.subscriptions.add(
      this.detailLoad$
        .pipe(
          switchMap((id) => {
            this.detailLoadingState.set(true);
            return this.gateway.getMessageDetail(id).pipe(
              finalize(() => this.detailLoadingState.set(false)),
              catchError((error: unknown) => {
                this.recordError(error, 'Failed to load delivery attempt log.');
                return EMPTY;
              }),
            );
          }),
        )
        .subscribe((detail) => this.selectedDetailState.set(detail)),
    );
  }

  private handleStreamPacket(packet: SseStreamPacket): void {
    switch (packet.kind) {
      case 'CONNECTED':
      case 'HEARTBEAT':
        this.connectionStateSignal.set('CONNECTED');
        this.lastHeartbeatState.set(packet.timestamp);
        this.clearTransientNetworkError();
        return;
      case 'STATE_CHANGE':
        this.connectionStateSignal.set(packet.state);
        return;
      case 'DISPATCH_EVENT':
        this.applyDispatchEvent(packet.event);
        return;
    }
  }

  private applyDispatchEvent(event: DispatchEvent): void {
    let foundInCurrentList = false;

    this.messagesState.update((items) =>
      items.map((item) => {
        if (item.id !== event.messageId) {
          return item;
        }
        foundInCurrentList = true;
        return this.mergeEventIntoMessage(item, event);
      }),
    );

    const selected = this.selectedDetailState();
    if (selected && selected.message.id === event.messageId) {
      this.selectedDetailState.set({
        ...selected,
        message: this.mergeEventIntoMessage(selected.message, event),
      });
      if (
        event.status === 'SENT' ||
        event.status === 'RETRY_SCHEDULED' ||
        event.status === 'DEAD_LETTER'
      ) {
        this.loadMessageDetail(event.messageId);
      }
    }

    const shouldReloadList =
      !foundInCurrentList &&
      this.pageState() === 0 &&
      (this.statusFilterState() === null || this.statusFilterState() === event.status);

    this.sseRefreshTrigger$.next({ reloadMessages: shouldReloadList });
  }

  private mergeEventIntoMessage(current: Message, event: DispatchEvent): Message {
    if (
      !canTransitionMonotonically(
        current.status,
        event.status,
        current.attemptCount,
        event.attemptCount,
      )
    ) {
      return current;
    }

    return {
      ...current,
      status: event.status,
      workerId: event.workerId ?? current.workerId,
      attemptCount: event.attemptCount,
      maxAttempts: event.maxAttempts,
      lastError: event.lastError,
      updatedAt: event.timestamp,
      sentAt: event.status === 'SENT' ? event.timestamp : current.sentAt,
    };
  }

  private upsertMessage(incoming: Message, incrementTotal: boolean): void {
    const existed = this.messagesState().some((item) => item.id === incoming.id);
    this.messagesState.update((items) => {
      if (existed) {
        return items.map((item) => (item.id === incoming.id ? incoming : item));
      }
      if (this.pageState() !== 0) {
        return items;
      }
      const filter = this.statusFilterState();
      if (filter && filter !== incoming.status) {
        return items;
      }
      return [incoming, ...items].slice(0, this.pageSizeState());
    });

    if (incrementTotal && !existed) {
      this.totalElementsState.update((total) => total + 1);
      if (this.totalPagesState() === 0) {
        this.totalPagesState.set(1);
      }
    }
  }

  private clearTransientNetworkError(): void {
    const current = this.feedbackState();
    if (current?.kind === 'error' && current.problem?.status === 0) {
      this.feedbackState.set(null);
    }
  }

  private recordError(error: unknown, fallbackMessage: string): void {
    const problem = this.isProblemDetail(error) ? error : undefined;
    this.feedbackState.set({
      kind: 'error',
      message: problem?.detail || fallbackMessage,
      correlationId: problem?.correlationId ?? null,
      problem,
    });
  }

  private isProblemDetail(value: unknown): value is ProblemDetailError {
    return (
      typeof value === 'object' &&
      value !== null &&
      'title' in value &&
      'status' in value &&
      'detail' in value
    );
  }
}
