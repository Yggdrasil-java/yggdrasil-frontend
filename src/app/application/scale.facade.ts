import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ShadowDeployment,
  ShadowDeploymentRequest,
  WebhookOutboxMessage,
  WebhookSubscriptionRequest,
  WebhookSubscriptionResponse,
} from '../domain/scale.models';
import { ScaleApiGateway } from '../infrastructure/scale-api.gateway';

@Injectable({ providedIn: 'root' })
export class ScaleFacade {
  private readonly gateway = inject(ScaleApiGateway);

  readonly shadowDeployments = signal<ShadowDeployment[]>([]);
  readonly webhooks = signal<WebhookSubscriptionResponse[]>([]);
  readonly deliveries = signal<WebhookOutboxMessage[]>([]);
  readonly error = signal<string | null>(null);

  async loadShadowDeployments(mandatorId: string | null): Promise<void> {
    if (!mandatorId) {
      this.shadowDeployments.set([]);
      return;
    }
    try {
      this.shadowDeployments.set(await firstValueFrom(this.gateway.listShadowDeployments(mandatorId)));
    } catch {
      this.shadowDeployments.set([]);
    }
  }

  async configureShadow(mandatorId: string, request: ShadowDeploymentRequest): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.configureShadowDeployment(mandatorId, request));
      await this.loadShadowDeployments(mandatorId);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Falha ao configurar Shadow Challenger');
    }
  }

  async deleteShadow(mandatorId: string, modelKey: string): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.deleteShadowDeployment(mandatorId, modelKey));
      await this.loadShadowDeployments(mandatorId);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Falha ao remover Shadow Challenger');
    }
  }

  async loadWebhooksAndDeliveries(mandatorId: string | null): Promise<void> {
    if (!mandatorId) {
      this.webhooks.set([]);
      this.deliveries.set([]);
      return;
    }
    try {
      const [subs, outbox] = await Promise.all([
        firstValueFrom(this.gateway.listWebhooks(mandatorId)),
        firstValueFrom(this.gateway.listDeliveries(mandatorId, 30)),
      ]);
      this.webhooks.set(subs);
      this.deliveries.set(outbox);
    } catch {
      this.webhooks.set([]);
      this.deliveries.set([]);
    }
  }

  async createWebhook(mandatorId: string, request: WebhookSubscriptionRequest): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.createWebhook(mandatorId, request));
      await this.loadWebhooksAndDeliveries(mandatorId);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Falha ao criar webhook');
    }
  }

  async deleteWebhook(mandatorId: string, subscriptionId: string): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.deleteWebhook(mandatorId, subscriptionId));
      await this.loadWebhooksAndDeliveries(mandatorId);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Falha ao remover webhook');
    }
  }

  async retryDelivery(mandatorId: string, deliveryId: number): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.retryDelivery(mandatorId, deliveryId));
      await this.loadWebhooksAndDeliveries(mandatorId);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Falha ao reenviar entrega do webhook');
    }
  }
}
