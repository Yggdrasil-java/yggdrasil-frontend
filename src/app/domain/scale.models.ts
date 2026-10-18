export interface ShadowDeployment {
  id: string;
  mandatorId: string;
  modelKey: string;
  challengerRevisionId: string;
  samplingPercentage: number;
  enabled: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface ShadowDeploymentRequest {
  modelKey: string;
  challengerRevisionId: string;
  samplingPercentage: number;
  enabled: boolean;
}

export interface WebhookSubscriptionResponse {
  id: string;
  mandatorId: string;
  name: string;
  targetUrl: string;
  hasSigningSecret: boolean;
  decisions: string[];
  enabled: boolean;
  timeoutMillis: number;
  maxRetries: number;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookSubscriptionRequest {
  name: string;
  targetUrl: string;
  signingSecret?: string | null;
  decisions?: string[];
  enabled?: boolean;
  timeoutMillis?: number;
  maxRetries?: number;
}

export type WebhookDeliveryStatus = 'PENDING' | 'DELIVERED' | 'DEAD_LETTER';

export interface WebhookOutboxMessage {
  id: number;
  subscriptionId: string;
  mandatorId: string;
  eventId: string;
  decision: string | null;
  payloadJson: string;
  status: WebhookDeliveryStatus;
  attemptCount: number;
  maxRetries: number;
  nextAttemptAt: string;
  lastHttpStatus: number | null;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}
