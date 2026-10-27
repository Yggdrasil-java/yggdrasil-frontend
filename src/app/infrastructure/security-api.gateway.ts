import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiKeySummary,
  CreatedApiKeyResponse,
  SecurityPrincipal,
} from '../domain/security.models';

@Injectable({ providedIn: 'root' })
export class SecurityApiGateway {
  private readonly http = inject(HttpClient);

  getCurrentPrincipal(): Observable<SecurityPrincipal> {
    return this.http.get<SecurityPrincipal>('/api/v1/security/me');
  }

  listApiKeys(mandatorId: string): Observable<ApiKeySummary[]> {
    return this.http.get<ApiKeySummary[]>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/api-keys`
    );
  }

  createApiKey(mandatorId: string, name: string, expiresAt?: string | null): Observable<CreatedApiKeyResponse> {
    return this.http.post<CreatedApiKeyResponse>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/api-keys`,
      { name, expiresAt: expiresAt || null }
    );
  }

  revokeApiKey(mandatorId: string, keyId: string): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/mandators/${encodeURIComponent(mandatorId)}/api-keys/${encodeURIComponent(keyId)}`
    );
  }
}
