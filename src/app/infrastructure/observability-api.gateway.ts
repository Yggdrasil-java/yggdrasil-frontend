import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BackendObservabilitySnapshot } from '../domain/observability.models';

@Injectable({ providedIn: 'root' })
export class ObservabilityApiGateway {
  private readonly http = inject(HttpClient);

  getOverview(mandatorId?: string | null): Observable<BackendObservabilitySnapshot> {
    let params = new HttpParams();
    if (mandatorId) {
      params = params.set('mandatorId', mandatorId);
    }
    return this.http.get<BackendObservabilitySnapshot>('/api/v1/observability/overview', { params });
  }

  reset(mandatorId?: string | null): Observable<BackendObservabilitySnapshot> {
    let params = new HttpParams();
    if (mandatorId) {
      params = params.set('mandatorId', mandatorId);
    }
    return this.http.post<BackendObservabilitySnapshot>('/api/v1/observability/reset', null, { params });
  }
}
