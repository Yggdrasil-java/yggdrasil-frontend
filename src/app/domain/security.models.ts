export type YggdrasilRole = 'VIEWER' | 'AUTHOR' | 'APPROVER' | 'ADMIN';

export interface SecurityPrincipal {
  securityEnabled: boolean;
  authenticated: boolean;
  username: string;
  roles: YggdrasilRole[];
  scopedMandatorId: string | null;
  environment?: string;
  testActorSwitcherEnabled?: boolean;
}

export interface ApiKeySummary {
  id: string;
  mandatorId: string;
  name: string;
  keyPrefix: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
}

export interface CreatedApiKeyResponse {
  apiKey: ApiKeySummary;
  rawApiKey: string;
}
