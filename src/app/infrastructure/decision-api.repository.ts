import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  EvaluateBatchRequest,
  EvaluateEventRequest,
  EvaluationResult,
  TraceLevel,
} from '../domain/evaluation.models';
import { ModelRevision } from '../domain/revision.models';

@Injectable({ providedIn: 'root' })
export class DecisionApiRepository {
  private readonly http = inject(HttpClient);

  evaluatePlayground(
    mandatorId: string,
    revisionId: string,
    payload: EvaluateEventRequest
  ): Observable<EvaluationResult> {
    return this.http.post<EvaluationResult>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/evaluate/revisions/${encodeURIComponent(revisionId)}/playground`,
      payload
    );
  }

  evaluateLive(
    mandatorId: string,
    modelKey: string,
    payload: EvaluateEventRequest,
    recordEvent = true,
    traceLevel: TraceLevel = 'FULL'
  ): Observable<EvaluationResult> {
    const params = new HttpParams()
      .set('recordEvent', String(recordEvent))
      .set('traceLevel', traceLevel);
    return this.http.post<EvaluationResult>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/evaluate/${encodeURIComponent(modelKey)}`,
      payload,
      { params }
    );
  }

  evaluateBatch(
    mandatorId: string,
    modelKey: string,
    payload: EvaluateBatchRequest
  ): Observable<EvaluationResult[]> {
    return this.http.post<EvaluationResult[]>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/evaluate/${encodeURIComponent(modelKey)}/batch`,
      payload
    );
  }

  evaluateInlineSandbox(
    revision: ModelRevision,
    event: EvaluateEventRequest
  ): Observable<EvaluationResult> {
    return this.http.post<EvaluationResult>('/api/v1/sandbox/evaluate', {
      revision,
      event,
    });
  }
}
