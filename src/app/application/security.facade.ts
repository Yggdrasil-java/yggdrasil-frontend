import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ApiKeySummary,
  CreatedApiKeyResponse,
  SecurityPrincipal,
} from '../domain/security.models';
import {
  getStoredBearerToken,
  setStoredBearerToken,
} from '../infrastructure/auth.interceptor';
import { SecurityApiGateway } from '../infrastructure/security-api.gateway';

@Injectable({ providedIn: 'root' })
export class SecurityFacade {
  private readonly gateway = inject(SecurityApiGateway);

  readonly principal = signal<SecurityPrincipal | null>(null);
  readonly bearerToken = signal<string>(getStoredBearerToken());
  readonly apiKeys = signal<ApiKeySummary[]>([]);
  readonly lastCreatedKey = signal<CreatedApiKeyResponse | null>(null);
  readonly error = signal<string | null>(null);

  async loadPrincipal(): Promise<void> {
    if (!this.bearerToken()) {
      this.principal.set(null);
      return;
    }
    try {
      const me = await firstValueFrom(this.gateway.getCurrentPrincipal());
      this.principal.set(me);
    } catch {
      this.principal.set(null);
    }
  }

  async updateBearerToken(token: string): Promise<void> {
    setStoredBearerToken(token);
    this.bearerToken.set(token.trim());
    await this.loadPrincipal();
  }

  clearSession(): void {
    setStoredBearerToken('');
    this.bearerToken.set('');
    this.principal.set(null);
  }

  async loadApiKeys(mandatorId: string | null): Promise<void> {
    this.error.set(null);
    if (!mandatorId) {
      this.apiKeys.set([]);
      return;
    }
    try {
      const list = await firstValueFrom(this.gateway.listApiKeys(mandatorId));
      this.apiKeys.set(list);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao carregar API Keys do mandator.');
    }
  }

  async createApiKey(mandatorId: string, name: string, expiresAt?: string | null): Promise<void> {
    this.error.set(null);
    try {
      const created = await firstValueFrom(this.gateway.createApiKey(mandatorId, name, expiresAt));
      this.lastCreatedKey.set(created);
      await this.loadApiKeys(mandatorId);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao gerar API Key.');
    }
  }

  async revokeApiKey(mandatorId: string, keyId: string): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.gateway.revokeApiKey(mandatorId, keyId));
      await this.loadApiKeys(mandatorId);
    } catch (err: any) {
      this.error.set(err?.error?.detail ?? 'Erro ao revogar API Key.');
    }
  }

  dismissCreatedKey(): void {
    this.lastCreatedKey.set(null);
  }
}
