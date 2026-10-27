import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  EvaluationAuditDetail,
  EvaluationAuditEntry,
  EventPage,
  EventQuery,
  EventRecord,
  IngestResponse,
  MandatorDecisionSummary,
} from '../domain/history.models';

@Injectable({ providedIn: 'root' })
export class EventHistoryApiRepository {
  private readonly http = inject(HttpClient);

  search(mandatorId: string, query: EventQuery): Observable<EventPage> {
    return this.http.post<EventPage>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/events/search`,
      query
    );
  }

  ingestBatch(mandatorId: string, events: EventRecord[]): Observable<IngestResponse> {
    return this.http.post<IngestResponse>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/events/ingest`,
      { events }
    );
  }

  listRecentAudit(mandatorId: string, limit = 30): Observable<EvaluationAuditEntry[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<EvaluationAuditEntry[]>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/events/audit`,
      { params }
    );
  }

  getAuditDetail(mandatorId: string, auditId: number): Observable<EvaluationAuditDetail> {
    return this.http.get<EvaluationAuditDetail>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/events/audit/${auditId}`
    );
  }

  summarizeDecisions(mandatorId: string): Observable<MandatorDecisionSummary> {
    return this.http.get<MandatorDecisionSummary>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/events/summary`
    );
  }
}
