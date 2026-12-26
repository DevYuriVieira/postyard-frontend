import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { DispatchGatewayPort, ListMessagesQuery } from '@application/ports/dispatch-gateway.port';
import {
  BatchDispatchResult,
  BatchPayload,
  DispatchMessagePayload,
  DispatchMessageResult,
  Message,
  MessageDetail,
  MessagePage,
} from '@domain/models/message.model';
import { ClusterState } from '@domain/models/worker.model';
import { toProblemDetailError } from './problem-detail.mapper';

@Injectable({ providedIn: 'root' })
export class DispatchHttpAdapter extends DispatchGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  override listMessages(query: ListMessagesQuery = {}): Observable<MessagePage> {
    let params = new HttpParams();
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.size !== undefined) {
      params = params.set('size', String(query.size));
    }

    return this.http
      .get<MessagePage>(`${this.baseUrl}/messages`, { params })
      .pipe(catchError((error) => throwError(() => toProblemDetailError(error))));
  }

  override getMessageDetail(id: string): Observable<MessageDetail> {
    return this.http
      .get<MessageDetail>(`${this.baseUrl}/messages/${encodeURIComponent(id)}`)
      .pipe(catchError((error) => throwError(() => toProblemDetailError(error))));
  }

  override dispatchMessage(payload: DispatchMessagePayload): Observable<DispatchMessageResult> {
    let headers = new HttpHeaders();
    const trimmedKey = payload.idempotencyKey?.trim();
    if (trimmedKey) {
      headers = headers.set('Idempotency-Key', trimmedKey);
    }

    return this.http
      .post<Message>(
        `${this.baseUrl}/messages`,
        {
          recipient: payload.recipient,
          subject: payload.subject,
          body: payload.body,
          simulateFailure: payload.simulateFailure,
        },
        { headers, observe: 'response' },
      )
      .pipe(
        map((response) => ({
          message: response.body as Message,
          deduplicated: response.headers.get('X-Idempotency-Replayed') === 'true',
        })),
        catchError((error) => throwError(() => toProblemDetailError(error))),
      );
  }

  override dispatchBatch(payload: BatchPayload): Observable<BatchDispatchResult> {
    return this.http
      .post<BatchDispatchResult>(`${this.baseUrl}/messages/batch`, {
        recipient: payload.recipient,
        subject: payload.subject,
        body: payload.body,
        count: payload.count,
        simulateFailure: payload.simulateFailure,
      })
      .pipe(catchError((error) => throwError(() => toProblemDetailError(error))));
  }

  override replayMessage(id: string): Observable<Message> {
    return this.http
      .post<Message>(`${this.baseUrl}/messages/${encodeURIComponent(id)}/replay`, {})
      .pipe(catchError((error) => throwError(() => toProblemDetailError(error))));
  }

  override getClusterState(): Observable<ClusterState> {
    return this.http
      .get<ClusterState>(`${this.baseUrl}/workers`)
      .pipe(catchError((error) => throwError(() => toProblemDetailError(error))));
  }
}
