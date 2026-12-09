import { Component, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MandatorFacade } from '../../application/mandator.facade';
import { SecurityFacade } from '../../application/security.facade';
import { ScaleFacade } from '../../application/scale.facade';
import { InfoTipComponent } from '../components/info-tip.component';

@Component({
  selector: 'ygg-integrations-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InfoTipComponent],
  template: `
    <div class="row" style="margin-bottom: 18px; align-items: flex-end; gap: 12px; flex-wrap: wrap;">
      <div>
        <div class="row" style="gap: 8px;">
          <h1 style="margin: 0; font-size: 24px;">Integrações, API Keys &amp; Webhooks</h1>
          <ygg-info-tip term="webhooksOutbox" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Credenciais <code class="mono">X-API-Key</code> isoladas por Mandator, notificações assíncronas HMAC-SHA256 e snippets prontos para conectar sua aplicação.
        </p>
      </div>
    </div>

    @if (mandatorFacade.selectedMandatorId(); as mandatorId) {
      @if (securityFacade.error()) {
        <div class="alert-error" style="margin-bottom: 14px;">{{ securityFacade.error() }}</div>
      }
      @if (scaleFacade.error()) {
        <div class="alert-error" style="margin-bottom: 14px;">{{ scaleFacade.error() }}</div>
      }

      <!-- Section 1: Runtime API Keys -->
      <section class="card" style="margin-bottom: 18px;">
        <div class="row" style="margin-bottom: 14px; gap: 10px; flex-wrap: wrap;">
          <div>
            <h3 style="margin: 0;">API Keys de Runtime — <span class="mono">{{ mandatorId }}</span></h3>
            <p class="muted" style="margin: 4px 0 0; font-size: 12.5px;">
              Autenticação dedicada para <code class="mono">POST /api/v1/mandators/{{ mandatorId }}/evaluate/&lt;modelKey&gt;</code> (hash SHA-256 + cache L1).
            </p>
          </div>
          <span class="spacer"></span>
          <input class="input" style="width: 220px;" [(ngModel)]="newKeyName" placeholder="Nome (ex: gateway-pix)" />
          <button
            class="btn btn-primary"
            type="button"
            [disabled]="!newKeyName.trim()"
            (click)="createKey(mandatorId)"
          >
            + Gerar API Key
          </button>
        </div>

        @if (securityFacade.lastCreatedKey(); as created) {
          <div class="alert-success" style="margin-bottom: 14px;">
            <div class="row">
              <strong>Nova API Key gerada (salve agora — exibida uma única vez):</strong>
              <span class="spacer"></span>
              <button class="btn btn-xs" type="button" (click)="securityFacade.dismissCreatedKey()">Fechar</button>
            </div>
            <div class="mono" style="margin-top: 8px; padding: 8px 10px; background: var(--bg-code); color: var(--text-code); border-radius: 6px; user-select: all;">
              {{ created.rawApiKey }}
            </div>
          </div>
        }

        @if (securityFacade.apiKeys().length === 0) {
          <p class="muted" style="margin: 0;">Nenhuma API Key criada para este Mandator ainda.</p>
        } @else {
          <table class="table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Prefixo</th>
                <th>Status</th>
                <th>Criada por</th>
                <th>Último uso</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (key of securityFacade.apiKeys(); track key.id) {
                <tr>
                  <td><strong>{{ key.name }}</strong></td>
                  <td class="mono">{{ key.keyPrefix }}...</td>
                  <td>
                    <span class="badge mono" [class.badge-champion]="key.active" [class.badge-danger]="!key.active">
                      {{ key.active ? 'ATIVA' : 'REVOGADA' }}
                    </span>
                  </td>
                  <td class="mono muted">{{ key.createdBy }}</td>
                  <td class="mono muted">{{ key.lastUsedAt ? (key.lastUsedAt | date:'short') : 'Nunca' }}</td>
                  <td style="text-align: right;">
                    @if (key.active) {
                      <button class="btn btn-danger btn-xs" type="button" (click)="securityFacade.revokeApiKey(mandatorId, key.id)">
                        Revogar
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>

      <!-- Section 2: Quick Integration Snippets -->
      <section class="card" style="margin-bottom: 18px;">
        <div class="row" style="justify-content: space-between; margin-bottom: 12px; gap: 10px; flex-wrap: wrap;">
          <div>
            <h3 style="margin: 0;">Conectar sua Aplicação (Runtime &lt; 1s)</h3>
            <div class="muted" style="font-size: 12.5px;">Copie e cole para chamar o motor em tempo real.</div>
          </div>
          <div class="row" style="gap: 6px;">
            <input class="input mono" style="width: 150px;" [(ngModel)]="snippetModelKey" placeholder="pix.fraud" />
            <div class="seg-mini">
              <button type="button" class="seg-mini-btn" [class.seg-mini-active]="snippetLang() === 'CURL'" (click)="snippetLang.set('CURL')">cURL</button>
              <button type="button" class="seg-mini-btn" [class.seg-mini-active]="snippetLang() === 'JAVA'" (click)="snippetLang.set('JAVA')">Java 25</button>
              <button type="button" class="seg-mini-btn" [class.seg-mini-active]="snippetLang() === 'NODE'" (click)="snippetLang.set('NODE')">Node / TS</button>
            </div>
            <button type="button" class="btn btn-xs" (click)="copySnippet(mandatorId)">
              {{ copied() ? 'Copiado!' : 'Copiar' }}
            </button>
          </div>
        </div>
        <pre class="code-box mono">{{ buildSnippet(mandatorId) }}</pre>
      </section>

      <!-- Section 3: Webhooks Outbound & Outbox -->
      <section class="card">
        <div class="row" style="margin-bottom: 12px; gap: 10px; flex-wrap: wrap;">
          <div>
            <h3 style="margin: 0;">Webhooks Outbound &amp; Outbox (HMAC-SHA256)</h3>
            <div class="muted" style="font-size: 12.5px;">
              Entregas assíncronas assinadas em <code class="mono">X-Yggdrasil-Signature-256</code> com backoff exponencial e DLQ.
            </div>
          </div>
          <span class="spacer"></span>
          <button class="btn btn-xs" type="button" (click)="scaleFacade.loadWebhooksAndDeliveries(mandatorId)">
            Atualizar Outbox
          </button>
        </div>

        <form (ngSubmit)="createWebhook(mandatorId)" class="row" style="gap: 8px; flex-wrap: wrap; margin-bottom: 14px;">
          <input class="input" name="whName" [(ngModel)]="newWebhookName" placeholder="Nome (ex: Antifraude Core)" style="max-width: 190px;" required />
          <input class="input mono" name="whUrl" [(ngModel)]="newWebhookUrl" placeholder="https://destino/webhook" style="min-width: 240px; flex: 1;" required />
          <input class="input mono" name="whDecisions" [(ngModel)]="newWebhookDecisions" placeholder="Decisões (ex: DECLINE,REVIEW)" style="max-width: 210px;" />
          <input class="input mono" name="whSecret" [(ngModel)]="newWebhookSecret" placeholder="HMAC Secret (opcional)" style="max-width: 190px;" />
          <button class="btn btn-primary" type="submit" [disabled]="!newWebhookName.trim() || !newWebhookUrl.trim()">
            + Adicionar Webhook
          </button>
        </form>

        @if (scaleFacade.webhooks().length === 0) {
          <p class="muted" style="margin: 0;">Nenhum webhook configurado para este Mandator.</p>
        } @else {
          <table class="table" style="margin-bottom: 16px;">
            <thead>
              <tr>
                <th>Nome</th>
                <th>URL</th>
                <th>Filtro Decisões</th>
                <th>HMAC</th>
                <th>Retries</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (wh of scaleFacade.webhooks(); track wh.id) {
                <tr>
                  <td><strong>{{ wh.name }}</strong></td>
                  <td class="mono muted">{{ wh.targetUrl }}</td>
                  <td class="mono">{{ wh.decisions.length > 0 ? wh.decisions.join(', ') : 'TODAS' }}</td>
                  <td>
                    <span class="badge mono" [class.badge-champion]="wh.hasSigningSecret" [class.badge-archived]="!wh.hasSigningSecret">
                      {{ wh.hasSigningSecret ? 'SHA-256' : 'SEM ASSIN.' }}
                    </span>
                  </td>
                  <td class="mono">{{ wh.maxRetries }}x ({{ wh.timeoutMillis }}ms)</td>
                  <td style="text-align: right;">
                    <button class="btn btn-danger btn-xs" type="button" (click)="scaleFacade.deleteWebhook(mandatorId, wh.id)">
                      Remover
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }

        @if (scaleFacade.deliveries().length > 0) {
          <div class="muted" style="font-size: 11.5px; font-weight: 700; margin-bottom: 6px; letter-spacing: 0.04em;">
            ÚLTIMAS ENTREGAS NO OUTBOX
          </div>
          <table class="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Evento</th>
                <th>Decisão</th>
                <th>Status</th>
                <th>Tentativas</th>
                <th>HTTP</th>
                <th>Erro</th>
              </tr>
            </thead>
            <tbody>
              @for (d of scaleFacade.deliveries(); track d.id) {
                <tr>
                  <td class="mono">{{ d.id }}</td>
                  <td class="mono">{{ d.eventId || '-' }}</td>
                  <td class="mono">{{ d.decision || '-' }}</td>
                  <td>
                    <span
                      class="badge mono"
                      [class.badge-champion]="d.status === 'DELIVERED'"
                      [class.badge-challenger]="d.status === 'PENDING'"
                      [class.badge-danger]="d.status === 'DEAD_LETTER'"
                    >
                      {{ d.status }}
                    </span>
                  </td>
                  <td class="mono">{{ d.attemptCount }}/{{ d.maxRetries }}</td>
                  <td class="mono">{{ d.lastHttpStatus || '-' }}</td>
                  <td class="muted" style="font-size: 11.5px;">{{ d.lastError || '-' }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    } @else {
      <div class="card" style="text-align: center; padding: 36px 20px;">
        <h3 style="margin: 0 0 6px;">Selecione um Mandator na barra lateral</h3>
        <p class="muted" style="margin: 0 0 14px;">API Keys e Webhooks são escopados por Mandator para garantir isolamento multi-tenant.</p>
        <div class="row" style="justify-content: center; gap: 8px;">
          <a routerLink="/wizard" class="btn btn-primary">Abrir Wizard Completo</a>
          <a routerLink="/mandators" class="btn">Gerenciar Mandators</a>
        </div>
      </div>
    }
  `,
  styles: [`
    .seg-mini {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .seg-mini-btn {
      padding: 4px 10px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .seg-mini-active {
      background: var(--bg-surface);
      color: var(--text-primary);
      box-shadow: var(--shadow-sm);
    }
    .code-box {
      margin: 0;
      padding: 14px;
      border-radius: 10px;
      background: var(--bg-code);
      color: var(--text-code);
      font-size: 12px;
      line-height: 1.5;
      overflow-x: auto;
    }
  `],
})
export class IntegrationsPage {
  readonly mandatorFacade = inject(MandatorFacade);
  readonly securityFacade = inject(SecurityFacade);
  readonly scaleFacade = inject(ScaleFacade);

  newKeyName = '';
  newWebhookName = '';
  newWebhookUrl = '';
  newWebhookDecisions = 'DECLINE,REVIEW';
  newWebhookSecret = '';
  snippetModelKey = 'pix.fraud';

  readonly snippetLang = signal<'CURL' | 'JAVA' | 'NODE'>('CURL');
  readonly copied = signal(false);

  constructor() {
    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      void this.securityFacade.loadApiKeys(mandatorId);
      void this.scaleFacade.loadWebhooksAndDeliveries(mandatorId);
    });
  }

  async createKey(mandatorId: string): Promise<void> {
    await this.securityFacade.createApiKey(mandatorId, this.newKeyName.trim());
    this.newKeyName = '';
  }

  async createWebhook(mandatorId: string): Promise<void> {
    const decisions = this.newWebhookDecisions.split(',').map((s) => s.trim()).filter(Boolean);
    await this.scaleFacade.createWebhook(mandatorId, {
      name: this.newWebhookName.trim(),
      targetUrl: this.newWebhookUrl.trim(),
      signingSecret: this.newWebhookSecret.trim() || null,
      decisions,
      enabled: true,
    });
    this.newWebhookName = '';
    this.newWebhookUrl = '';
    this.newWebhookSecret = '';
  }

  buildSnippet(mandatorId: string): string {
    const model = this.snippetModelKey.trim() || 'pix.fraud';
    const url = `http://localhost:8080/api/v1/mandators/${mandatorId}/evaluate/${model}`;
    const apiKey = this.securityFacade.lastCreatedKey()?.rawApiKey ?? 'ygg_live_SUA_API_KEY';

    if (this.snippetLang() === 'CURL') {
      return `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: ${apiKey}" \\\n  -d '{"eventId":"tx-9001","facts":{"amount":8900,"payer":{"accountId":"acc-1001"},"payee":{"pixKey":"fraude@evil-bank.com"},"device":{"country":"RU"}}}'`;
    }
    if (this.snippetLang() === 'JAVA') {
      return `HttpClient client = HttpClient.newHttpClient();\nHttpRequest req = HttpRequest.newBuilder(URI.create("${url}"))\n    .header("Content-Type", "application/json")\n    .header("X-API-Key", "${apiKey}")\n    .POST(HttpRequest.BodyPublishers.ofString("""\n        {"eventId":"tx-9001","facts":{"amount":8900,"device":{"country":"RU"}}}\n        """))\n    .build();\nHttpResponse<String> res = client.send(req, HttpResponse.BodyHandlers.ofString());`;
    }
    return `const res = await fetch("${url}", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    "X-API-Key": "${apiKey}",\n  },\n  body: JSON.stringify({\n    eventId: "tx-9001",\n    facts: { amount: 8900, payer: { accountId: "acc-1001" }, device: { country: "RU" } },\n  }),\n});\nconst decision = await res.json();`;
  }

  copySnippet(mandatorId: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(this.buildSnippet(mandatorId));
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    }
  }
}
