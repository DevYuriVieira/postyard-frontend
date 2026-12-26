import { Observable } from 'rxjs';
import {
  BatchDispatchResult,
  BatchPayload,
  DispatchMessagePayload,
  DispatchMessageResult,
  Message,
  MessageDetail,
  MessagePage,
  MessageStatus,
} from '@domain/models/message.model';
import { ClusterState, SseStreamPacket } from '@domain/models/worker.model';

export interface ListMessagesQuery {
  readonly status?: MessageStatus | null;
  readonly page?: number;
  readonly size?: number;
}

export abstract class DispatchGatewayPort {
  abstract listMessages(query?: ListMessagesQuery): Observable<MessagePage>;
  abstract getMessageDetail(id: string): Observable<MessageDetail>;
  abstract dispatchMessage(payload: DispatchMessagePayload): Observable<DispatchMessageResult>;
  abstract dispatchBatch(payload: BatchPayload): Observable<BatchDispatchResult>;
  abstract replayMessage(id: string): Observable<Message>;
  abstract getClusterState(): Observable<ClusterState>;
}

export abstract class DispatchStreamPort {
  abstract connect(): Observable<SseStreamPacket>;
}
