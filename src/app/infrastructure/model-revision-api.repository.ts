import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  GovernanceAuditEntry,
  ModelRevision,
  PromotionRequest,
  PromotionResult,
  ValidationResult,
} from '../domain/revision.models';
import { PreGoLiveDiffResponse, RevisionDiffReport } from '../domain/revision-diff.models';

@Injectable({ providedIn: 'root' })
export class ModelRevisionApiRepository {
  private readonly http = inject(HttpClient);

  list(mandatorId: string, modelKey?: string): Observable<ModelRevision[]> {
    const query = modelKey ? `?modelKey=${encodeURIComponent(modelKey)}` : '';
    return this.http.get<ModelRevision[]>(`/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions${query}`);
  }

  createChallenger(mandatorId: string, draft: ModelRevision): Observable<ModelRevision> {
    return this.http.post<ModelRevision>(`/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions`, draft);
  }

  updateChallenger(mandatorId: string, revisionId: string, payload: ModelRevision): Observable<ModelRevision> {
    return this.http.put<ModelRevision>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}`,
      payload
    );
  }

  clone(mandatorId: string, revisionId: string): Observable<ModelRevision> {
    return this.http.post<ModelRevision>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/clone`,
      {}
    );
  }

  validate(mandatorId: string, revisionId: string): Observable<ValidationResult> {
    return this.http.post<ValidationResult>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/validate`,
      {}
    );
  }

  promote(mandatorId: string, revisionId: string): Observable<PromotionResult> {
    return this.http.post<PromotionResult>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/promote`,
      {}
    );
  }

  requestPromotion(mandatorId: string, revisionId: string, comment?: string): Observable<PromotionRequest> {
    return this.http.post<PromotionRequest>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/request-promotion`,
      { comment: comment || null }
    );
  }

  approvePromotion(mandatorId: string, revisionId: string, comment?: string): Observable<PromotionResult> {
    return this.http.post<PromotionResult>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/approve-promotion`,
      { comment: comment || null }
    );
  }

  rejectPromotion(mandatorId: string, revisionId: string, comment?: string): Observable<PromotionRequest> {
    return this.http.post<PromotionRequest>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/reject-promotion`,
      { comment: comment || null }
    );
  }

  listPromotionRequests(mandatorId: string, limit = 50): Observable<PromotionRequest[]> {
    return this.http.get<PromotionRequest[]>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/promotion-requests?limit=${limit}`
    );
  }

  rollback(mandatorId: string, revisionId: string): Observable<PromotionResult> {
    return this.http.post<PromotionResult>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(revisionId)}/rollback`,
      {}
    );
  }

  listGovernanceAudit(mandatorId: string, limit = 50): Observable<GovernanceAuditEntry[]> {
    return this.http.get<GovernanceAuditEntry[]>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/governance-audit?limit=${limit}`
    );
  }

  compareRevisions(
    mandatorId: string,
    baseRevisionId: string,
    targetRevisionId: string
  ): Observable<RevisionDiffReport> {
    return this.http.get<RevisionDiffReport>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(baseRevisionId)}/diff/${encodeURIComponent(targetRevisionId)}`
    );
  }

  preGoLiveDiff(mandatorId: string, challengerRevisionId: string): Observable<PreGoLiveDiffResponse> {
    return this.http.get<PreGoLiveDiffResponse>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/revisions/${encodeURIComponent(challengerRevisionId)}/pre-golive-diff`
    );
  }
}
