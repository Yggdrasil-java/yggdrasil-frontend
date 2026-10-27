import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ShadowDeployment,
  ShadowDeploymentRequest,
  WebhookOutboxMessage,
  WebhookSubscriptionRequest,
  WebhookSubscriptionResponse,
} from '../domain/scale.models';

@Injectable({ providedIn: 'root' })
export class ScaleApiGateway {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/mandators';

  listShadowDeployments(mandatorId: string): Observable<ShadowDeployment[]> {
    return this.http.get<ShadowDeployment[]>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/shadow-deployments`
    );
  }

  configureShadowDeployment(
    mandatorId: string,
    request: ShadowDeploymentRequest
  ): Observable<ShadowDeployment> {
    return this.http.put<ShadowDeployment>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/shadow-deployments`,
      request
    );
  }

  deleteShadowDeployment(mandatorId: string, modelKey: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/shadow-deployments/${encodeURIComponent(modelKey)}`
    );
  }

  listWebhooks(mandatorId: string): Observable<WebhookSubscriptionResponse[]> {
    return this.http.get<WebhookSubscriptionResponse[]>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/webhooks`
    );
  }

  createWebhook(
    mandatorId: string,
    request: WebhookSubscriptionRequest
  ): Observable<WebhookSubscriptionResponse> {
    return this.http.post<WebhookSubscriptionResponse>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/webhooks`,
      request
    );
  }

  deleteWebhook(mandatorId: string, subscriptionId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/webhooks/${encodeURIComponent(subscriptionId)}`
    );
  }

  listDeliveries(mandatorId: string, limit = 30): Observable<WebhookOutboxMessage[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<WebhookOutboxMessage[]>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/webhooks/deliveries`,
      { params }
    );
  }

  retryDelivery(mandatorId: string, deliveryId: number): Observable<WebhookOutboxMessage> {
    return this.http.post<WebhookOutboxMessage>(
      `${this.baseUrl}/${encodeURIComponent(mandatorId)}/webhooks/deliveries/${deliveryId}/retry`,
      {}
    );
  }
}
