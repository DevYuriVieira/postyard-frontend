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
  private readonly selectedIdState = signal<string | null>(null);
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
  private readonly clusterLoad$ = new Subject<boolean>();
  private readonly pipelineSubscriptions = new Subscription();
  private sessionSubscriptions = new Subscription();

  readonly messages = this.messagesState.asReadonly();
  readonly page = this.pageState.asReadonly();
  readonly pageSize = this.pageSizeState.asReadonly();
  readonly totalElements = this.totalElementsState.asReadonly();
  readonly totalPages = this.totalPagesState.asReadonly();
  readonly statusFilter = this.statusFilterState.asReadonly();
  readonly workers = this.workersState.asReadonly();
  readonly metrics = this.metricsState.asReadonly();
  readonly selectedMessageId = this.selectedIdState.asReadonly();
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
    this.destroyRef.onDestroy(() => {
      this.disconnect();
      this.pipelineSubscriptions.unsubscribe();
    });
  }

  initialize(pollIntervalMs = DEFAULT_POLL_INTERVAL_MS): void {
    this.disconnect();
    this.sessionSubscriptions = new Subscription();
    this.connectionStateSignal.set('CONNECTING');
    this.refreshAll();

    // Coalesce bursty SSE events (e.g., 30-email batches) into single cluster/list refreshes.
    this.sessionSubscriptions.add(
      this.sseRefreshTrigger$.pipe(debounceTime(SSE_REFRESH_DEBOUNCE_MS)).subscribe((trigger) => {
        this.refreshClusterState(true);
        if (trigger.reloadMessages) {
          this.messageLoad$.next({ page: this.pageState(), showLoading: false });
        }
      }),
    );

    this.sessionSubscriptions.add(
      this.stream.connect().subscribe({
        next: (packet) => this.handleStreamPacket(packet),
        error: () => this.connectionStateSignal.set('RECONNECTING'),
      }),
    );

    if (pollIntervalMs > 0) {
      this.sessionSubscriptions.add(
        interval(pollIntervalMs).subscribe(() => {
          if (!this.isDocumentHidden()) {
            this.refreshClusterState(true);
          }
        }),
      );
    }

    if (typeof document !== 'undefined') {
      const onVisibility = (): void => {
        if (!this.isDocumentHidden()) {
          this.refreshClusterState(true);
          this.messageLoad$.next({ page: this.pageState(), showLoading: false });
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      this.sessionSubscriptions.add(() =>
        document.removeEventListener('visibilitychange', onVisibility),
      );
    }
  }

  disconnect(): void {
    this.sessionSubscriptions.unsubscribe();
    this.sessionSubscriptions = new Subscription();
    this.connectionStateSignal.set('DISCONNECTED');
  }

  setStatusFilter(status: MessageStatus | null): void {
    this.statusFilterState.set(status);
    this.pageState.set(0);
    this.clearSelectedDetail();
    this.messageLoad$.next({ page: 0, showLoading: true });
  }

  loadPage(page: number): void {
    const safePage = Math.max(0, page);
    this.pageState.set(safePage);
    this.clearSelectedDetail();
    this.messageLoad$.next({ page: safePage, showLoading: true });
  }

  refreshAll(): void {
    this.messageLoad$.next({ page: this.pageState(), showLoading: true });
    this.refreshClusterState(false);
  }

  refreshClusterState(silentOnError = false): void {
    this.clusterLoad$.next(silentOnError);
  }

  loadMessageDetail(id: string): void {
    this.selectedIdState.set(id);
    if (this.selectedDetailState()?.message.id !== id) {
      this.selectedDetailState.set(null);
    }
    this.detailLoad$.next(id);
  }

  clearSelectedDetail(): void {
    this.selectedIdState.set(null);
    this.selectedDetailState.set(null);
  }

  dispatchMessage(payload: DispatchMessagePayload): void {
    this.isSubmittingState.set(true);
    this.feedbackState.set(null);

    this.pipelineSubscriptions.add(
      this.gateway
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
        }),
    );
  }

  dispatchBatch(payload: BatchPayload): void {
    this.isSubmittingState.set(true);
    this.feedbackState.set(null);

    this.pipelineSubscriptions.add(
      this.gateway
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
        }),
    );
  }

  replayDeadLetter(id: string): void {
    this.replayingIdState.set(id);
    this.feedbackState.set(null);

    this.pipelineSubscriptions.add(
      this.gateway
        .replayMessage(id)
        .pipe(finalize(() => this.replayingIdState.set(null)))
        .subscribe({
          next: (replayed) => {
            this.upsertMessage(replayed, false);
            if (this.selectedIdState() === id) {
              this.loadMessageDetail(id);
            }
            this.refreshClusterState(true);
            this.feedbackState.set({
              kind: 'success',
              message: 'Dead-letter message re-queued for delivery.',
              correlationId: replayed.correlationId,
            });
          },
          error: (error: unknown) =>
            this.recordError(error, 'Failed to replay dead-letter message.'),
        }),
    );
  }

  dismissFeedback(): void {
    this.feedbackState.set(null);
  }

  private wireLoadPipelines(): void {
    this.pipelineSubscriptions.add(
      this.messageLoad$
        .pipe(
          switchMap(({ page, showLoading }) => {
            if (showLoading) {
              this.isLoadingState.set(true);
            }
            return this.gateway
              .listMessages({ status: this.statusFilterState(), page, size: this.pageSizeState() })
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

    this.pipelineSubscriptions.add(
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
        .subscribe((detail) => {
          if (this.selectedIdState() === detail.message.id) {
            this.selectedDetailState.set(detail);
          }
        }),
    );

    this.pipelineSubscriptions.add(
      this.clusterLoad$
        .pipe(
          switchMap((silentOnError) =>
            this.gateway.getClusterState().pipe(
              catchError((error: unknown) => {
                this.clusterDegradedState.set(true);
                if (!silentOnError) {
                  this.recordError(error, 'Failed to fetch worker cluster state.');
                }
                return EMPTY;
              }),
            ),
          ),
        )
        .subscribe((state) => {
          this.workersState.set(state.workers);
          this.metricsState.set(state.metrics);
          this.clusterDegradedState.set(false);
          this.clearTransientNetworkError();
        }),
    );
  }

  private handleStreamPacket(packet: SseStreamPacket): void {
    if (packet.kind === 'CONNECTED' || packet.kind === 'HEARTBEAT') {
      this.connectionStateSignal.set('CONNECTED');
      this.lastHeartbeatState.set(packet.timestamp);
      this.clearTransientNetworkError();
    } else if (packet.kind === 'STATE_CHANGE') {
      this.connectionStateSignal.set(packet.state);
    } else {
      this.applyDispatchEvent(packet.event);
    }
  }

  private applyDispatchEvent(event: DispatchEvent): void {
    let foundInCurrentList = false;
    let evictedFromActiveFilter = false;
    const activeFilter = this.statusFilterState();

    this.messagesState.update((items) =>
      items.map((item) => {
        if (item.id !== event.messageId) {
          return item;
        }
        foundInCurrentList = true;
        const merged = this.mergeEventIntoMessage(item, event);
        if (activeFilter !== null && merged.status !== activeFilter) {
          evictedFromActiveFilter = true;
        }
        return merged;
      }),
    );

    const selected = this.selectedDetailState();
    if (selected && selected.message.id === event.messageId) {
      this.selectedDetailState.set({
        ...selected,
        message: this.mergeEventIntoMessage(selected.message, event),
      });
      if (event.status !== 'QUEUED' && event.status !== 'PROCESSING') {
        this.loadMessageDetail(event.messageId);
      }
    }

    const shouldReloadList =
      evictedFromActiveFilter ||
      (!foundInCurrentList &&
        this.pageState() === 0 &&
        (activeFilter === null || activeFilter === event.status));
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
      const filter = this.statusFilterState();
      if (this.pageState() !== 0 || (filter && filter !== incoming.status)) {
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

  private isDocumentHidden(): boolean {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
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
