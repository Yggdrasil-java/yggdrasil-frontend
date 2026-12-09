import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MetadataFacade } from '../../application/metadata.facade';
import { TranslatePipe } from '../components/translate.pipe';
import {
  YGGDRASIL_ADRS,
  YGGDRASIL_FAQS,
  YGGDRASIL_LATENCY_BUDGET,
  YGGDRASIL_SNIPPETS,
} from '../../domain/docs.data';

type DocsTab = 'QUICKSTART' | 'OPERATORS' | 'ADRS' | 'SLA_SPEC' | 'FAQ';

@Component({
  selector: 'ygg-docs-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <div class="row" style="margin-bottom: 16px; align-items: flex-start; flex-wrap: wrap;">
      <div>
        <h2 style="margin: 0;">{{ 'docs.title' | t }}</h2>
        <p class="muted" style="margin: 4px 0 0 0;">
          {{ 'docs.subtitle' | t }}
        </p>
      </div>
      <span class="spacer"></span>
      <div class="row" style="gap: 8px;">
        <a class="btn" href="/swagger-ui.html" target="_blank" rel="noopener">Swagger / OpenAPI 3</a>
        <a class="btn" href="http://localhost:3000" target="_blank" rel="noopener">Grafana APM (LGTM)</a>
        <a class="btn btn-primary" routerLink="/playground">Abrir Playground</a>
      </div>
    </div>

    <!-- Search + Tabs Bar -->
    <div class="card" style="margin-bottom: 16px; display: flex; flex-direction: column; gap: 12px;">
      <div class="row" style="gap: 10px; flex-wrap: wrap;">
        <input
          class="input"
          style="flex: 1; min-width: 240px;"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
          [placeholder]="'docs.searchPlaceholder' | t"
        />
        @if (searchQuery()) {
          <button class="btn" type="button" (click)="searchQuery.set('')">{{ 'playground.clear' | t }}</button>
        }
      </div>

      <div class="tabs-bar">
        <button class="tab-btn" [class.tab-active]="activeTab() === 'QUICKSTART'" (click)="activeTab.set('QUICKSTART')">
          {{ 'docs.tabQuickstart' | t }}
        </button>
        <button class="tab-btn" [class.tab-active]="activeTab() === 'OPERATORS'" (click)="activeTab.set('OPERATORS')">
          {{ 'docs.tabOperators' | t:{ count: filteredOperators().length } }}
        </button>
        <button class="tab-btn" [class.tab-active]="activeTab() === 'ADRS'" (click)="activeTab.set('ADRS')">
          {{ 'docs.tabAdrs' | t:{ count: filteredAdrs().length } }}
        </button>
        <button class="tab-btn" [class.tab-active]="activeTab() === 'SLA_SPEC'" (click)="activeTab.set('SLA_SPEC')">
          {{ 'docs.tabSla' | t }}
        </button>
        <button class="tab-btn" [class.tab-active]="activeTab() === 'FAQ'" (click)="activeTab.set('FAQ')">
          {{ 'docs.tabFaq' | t:{ count: filteredFaqs().length } }}
        </button>
      </div>
    </div>

    <!-- TAB 1: QUICKSTART & CONCEPTUAL GUIDE -->
    @if (activeTab() === 'QUICKSTART') {
      <div class="steps-grid" style="margin-bottom: 16px;">
        <div class="card step-card">
          <div class="step-num mono">01</div>
          <strong>Criar Mandator &amp; Seguranca</strong>
          <p class="muted">Configure o tenant isolado, ative <strong>4-Eyes</strong> opcionalmente e gere uma <code class="mono">X-API-Key</code>.</p>
          <a class="btn btn-sm" routerLink="/mandators">Ir para Mandators</a>
        </div>
        <div class="card step-card">
          <div class="step-num mono">02</div>
          <strong>Modelar Regras &amp; Profiling</strong>
          <p class="muted">Crie uma revisao <code class="mono">CHALLENGER</code> com Regras, Final Rules, Counters, Precedents e Listas.</p>
          <a class="btn btn-sm" routerLink="/revisions">Ir para Revisoes</a>
        </div>
        <div class="card step-card">
          <div class="step-num mono">03</div>
          <strong>Testar no Playground &amp; Simular</strong>
          <p class="muted">Inspecione o fluxo visual <strong>BPMN</strong> passo a passo e rode backtesting paralelo em Virtual Threads.</p>
          <a class="btn btn-sm" routerLink="/playground">Ir para Playground</a>
        </div>
        <div class="card step-card">
          <div class="step-num mono">04</div>
          <strong>Go-Live, Shadow &amp; APM</strong>
          <p class="muted">Valide o Change Report, ative Live Shadow Challenger, promova para <code class="mono">CHAMPION</code> e acompanhe no LGTM.</p>
          <a class="btn btn-sm" routerLink="/dashboard">Ir para Dashboard</a>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 14px;">
        @for (snip of snippets; track snip.id) {
          <div class="card">
            <div class="row" style="margin-bottom: 8px;">
              <div>
                <strong>{{ snip.title }}</strong>
                <div class="muted" style="font-size: 12px;">{{ snip.subtitle }}</div>
              </div>
              <span class="spacer"></span>
              <span class="badge badge-info mono">{{ snip.language }}</span>
              <button class="btn btn-sm" type="button" (click)="copySnippet(snip.id, snip.code)">
                {{ copiedSnippetId() === snip.id ? 'Copiado!' : 'Copiar' }}
              </button>
            </div>
            <pre class="code-block mono">{{ snip.code }}</pre>
          </div>
        }
      </div>
    }

    <!-- TAB 2: LIVE OPERATORS & PROFILING CATALOG -->
    @if (activeTab() === 'OPERATORS') {
      <div class="card" style="margin-bottom: 16px;">
        <div class="row" style="margin-bottom: 12px; flex-wrap: wrap;">
          <strong>Catalogo Vivo de Operadores ({{ filteredOperators().length }})</strong>
          <span class="badge badge-champion">Sincronizado com /api/v1/metadata</span>
          <span class="spacer"></span>
          <select class="select" style="width: 220px;" [ngModel]="selectedCategory()" (ngModelChange)="selectedCategory.set($event)">
            <option value="">Todas as categorias</option>
            @for (cat of categories(); track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
        </div>

        <table class="table">
          <thead>
            <tr>
              <th>Operador</th>
              <th>Categoria</th>
              <th>Tipo de Valor Esperado</th>
              <th>Exige Valor?</th>
            </tr>
          </thead>
          <tbody>
            @for (op of filteredOperators(); track op.code) {
              <tr>
                <td class="mono"><strong>{{ op.code }}</strong></td>
                <td><span class="badge badge-info mono">{{ op.category }}</span></td>
                <td class="mono muted">{{ op.expectedValueKind }}</td>
                <td>
                  <span class="badge" [class.badge-champion]="op.requiresValue" [class.badge-archived]="!op.requiresValue">
                    {{ op.requiresValue ? 'SIM' : 'UNARIO' }}
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (metadataFacade.metadata(); as meta) {
        <div class="grid-2">
          <div class="card">
            <h4 style="margin: 0 0 10px 0;">Agregadores de Counters ({{ meta.counterAggregations.length }})</h4>
            <div class="chip-wrap">
              @for (agg of meta.counterAggregations; track agg) {
                <span class="badge badge-champion mono">{{ agg }}</span>
              }
            </div>
          </div>
          <div class="card">
            <h4 style="margin: 0 0 10px 0;">Operacoes de Precedents ({{ meta.precedentOperations.length }})</h4>
            <div class="chip-wrap">
              @for (prec of meta.precedentOperations; track prec) {
                <span class="badge badge-challenger mono">{{ prec }}</span>
              }
            </div>
          </div>
        </div>
      }
    }

    <!-- TAB 3: ARCHITECTURE DECISION RECORDS -->
    @if (activeTab() === 'ADRS') {
      <div style="display: flex; flex-direction: column; gap: 12px;">
        @for (adr of filteredAdrs(); track adr.id) {
          <div class="card adr-card" (click)="toggleAdr(adr.id)">
            <div class="row" style="cursor: pointer;">
              <span class="badge badge-champion mono">{{ adr.id }}</span>
              <strong>{{ adr.title }}</strong>
              <span class="spacer"></span>
              <span class="badge badge-info">{{ adr.area }}</span>
              <span class="muted mono" style="font-size: 12px;">{{ expandedAdrId() === adr.id ? '[-]' : '[+]' }}</span>
            </div>

            @if (expandedAdrId() === adr.id || searchQuery().trim().length > 0) {
              <div class="adr-body">
                <div><span class="muted adr-label">CONTEXTO:</span> {{ adr.context }}</div>
                <div><span class="muted adr-label">DECISAO:</span> {{ adr.decision }}</div>
                <div><span class="muted adr-label">CONSEQUENCIAS:</span> {{ adr.consequences }}</div>
              </div>
            }
          </div>
        }
      </div>
    }

    <!-- TAB 4: SLA BUDGET, RF/RNF & RBAC -->
    @if (activeTab() === 'SLA_SPEC') {
      <div class="card" style="margin-bottom: 16px;">
        <div class="row" style="margin-bottom: 10px;">
          <div>
            <strong>Orcamento de Latencia — Meta SLA &lt; 1.000 ms (Alvo Operacional p99 &lt; 25 ms)</strong>
            <div class="muted" style="font-size: 12px;">
              Especificacao completa em <code class="mono">docs/SPECIFICATION.md</code> e <code class="mono">docs/PERFORMANCE.md</code>.
            </div>
          </div>
          <span class="spacer"></span>
          <span class="badge badge-champion mono">HARD SLA &lt; 1000 ms</span>
        </div>

        <table class="table">
          <thead>
            <tr>
              <th>Etapa do Pipeline</th>
              <th>Caminho</th>
              <th>Alvo (p99)</th>
              <th>Mecanismo de Garantia</th>
            </tr>
          </thead>
          <tbody>
            @for (row of latencyBudget; track row.stage) {
              <tr>
                <td><strong>{{ row.stage }}</strong></td>
                <td>
                  <span class="badge mono" [class.badge-info]="row.path === 'SINCRONO'" [class.badge-archived]="row.path === 'ASSINCRONO'">
                    {{ row.path }}
                  </span>
                </td>
                <td class="mono">{{ row.target }}</td>
                <td class="muted">{{ row.mechanism }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div class="card">
        <strong style="display: block; margin-bottom: 10px;">Matriz de Seguranca RBAC &amp; Isolamento Multi-Tenant</strong>
        <table class="table">
          <thead>
            <tr>
              <th>Superficie / Acao</th>
              <th>X-API-Key</th>
              <th>VIEWER</th>
              <th>AUTHOR</th>
              <th>APPROVER</th>
              <th>ADMIN</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code class="mono">POST /evaluate/&#123;modelKey&#125;</code> (proprio Mandator)</td>
              <td class="mono ok">SIM</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td>
            </tr>
            <tr>
              <td>Leitura, Playground, Pesquisa Historica, Simulacoes, Diff</td>
              <td class="mono no">403</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td>
            </tr>
            <tr>
              <td>Autoria (Challenger, Listas, Shadow, Solicitar 4-Eyes)</td>
              <td class="mono no">403</td><td class="mono no">403</td><td class="mono ok">SIM</td><td class="mono no">403</td><td class="mono ok">SIM</td>
            </tr>
            <tr>
              <td>Aprovar / Rejeitar 4-Eyes, Promover, Rollback Emergencial</td>
              <td class="mono no">403</td><td class="mono no">403</td><td class="mono no">403</td><td class="mono ok">SIM</td><td class="mono ok">SIM</td>
            </tr>
            <tr>
              <td>Mandators, API Keys, Webhooks, Cache Purge, Reset Metrics</td>
              <td class="mono no">403</td><td class="mono no">403</td><td class="mono no">403</td><td class="mono no">403</td><td class="mono ok">SIM</td>
            </tr>
          </tbody>
        </table>
      </div>
    }

    <!-- TAB 5: TECHNICAL FAQ -->
    @if (activeTab() === 'FAQ') {
      <div class="row" style="gap: 8px; flex-wrap: wrap; margin-bottom: 14px;">
        <button class="tab-btn" [class.tab-active]="selectedFaqCategory() === ''" (click)="selectedFaqCategory.set('')">
          Todas
        </button>
        @for (cat of faqCategories; track cat) {
          <button class="tab-btn" [class.tab-active]="selectedFaqCategory() === cat" (click)="selectedFaqCategory.set(cat)">
            {{ cat }}
          </button>
        }
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px;">
        @for (faq of filteredFaqs(); track faq.id) {
          <div class="card adr-card" (click)="toggleFaq(faq.id)">
            <div class="row" style="cursor: pointer;">
              <strong>{{ faq.question }}</strong>
              <span class="spacer"></span>
              <span class="badge badge-info">{{ faq.category }}</span>
              <span class="muted mono" style="font-size: 12px;">{{ expandedFaqId() === faq.id ? '[-]' : '[+]' }}</span>
            </div>
            @if (expandedFaqId() === faq.id || searchQuery().trim().length > 0) {
              <p class="muted" style="margin: 10px 0 0 0; line-height: 1.6;">{{ faq.answer }}</p>
            }
          </div>
        }
        @if (filteredFaqs().length === 0) {
          <div class="card"><p class="muted" style="margin: 0;">Nenhuma pergunta encontrada para o filtro informado.</p></div>
        }
      </div>
    }
  `,
  styles: [`
    .tabs-bar {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .tab-btn {
      padding: 7px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      color: var(--text-secondary);
      cursor: pointer;
      font-size: 12.5px;
      font-weight: 600;
    }
    .tab-active {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--on-accent);
    }
    .steps-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .step-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }
    .step-num {
      font-size: 11px;
      font-weight: 700;
      color: var(--on-success-bg);
      background: var(--success-bg);
      padding: 2px 8px;
      border-radius: 999px;
    }
    .code-block {
      margin: 0;
      padding: 12px;
      border-radius: 8px;
      background: var(--bg-code);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      overflow-x: auto;
      line-height: 1.5;
    }
    .chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .adr-card {
      transition: border-color 0.15s ease;
    }
    .adr-card:hover {
      border-color: var(--accent);
    }
    .adr-body {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 13px;
      line-height: 1.55;
    }
    .adr-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .ok { color: var(--success); font-weight: 600; }
    .no { color: var(--danger); font-weight: 600; }
    .btn-sm { padding: 5px 10px; font-size: 12px; }
  `],
})
export class DocsPage {
  readonly metadataFacade = inject(MetadataFacade);

  readonly activeTab = signal<DocsTab>('QUICKSTART');
  readonly searchQuery = signal('');
  readonly selectedCategory = signal('');
  readonly selectedFaqCategory = signal('');
  readonly expandedAdrId = signal<string | null>('ADR-001');
  readonly expandedFaqId = signal<string | null>('faq-sla');
  readonly copiedSnippetId = signal<string | null>(null);

  readonly snippets = YGGDRASIL_SNIPPETS;
  readonly latencyBudget = YGGDRASIL_LATENCY_BUDGET;
  readonly faqCategories = [
    'Performance & SLA',
    'Arquitetura & Dados',
    'Seguranca & 4-Eyes',
    'Operacao & Observabilidade',
  ] as const;

  readonly categories = computed(() => this.metadataFacade.metadata()?.operatorCategories ?? []);

  readonly filteredOperators = computed(() => {
    const ops = this.metadataFacade.metadata()?.operators ?? [];
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();
    return ops.filter((op) => {
      if (cat && op.category !== cat) return false;
      if (!q) return true;
      return (
        op.code.toLowerCase().includes(q) ||
        op.category.toLowerCase().includes(q) ||
        op.expectedValueKind.toLowerCase().includes(q)
      );
    });
  });

  readonly filteredAdrs = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return YGGDRASIL_ADRS;
    return YGGDRASIL_ADRS.filter(
      (a) =>
        a.id.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.area.toLowerCase().includes(q) ||
        a.context.toLowerCase().includes(q) ||
        a.decision.toLowerCase().includes(q)
    );
  });

  readonly filteredFaqs = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedFaqCategory();
    return YGGDRASIL_FAQS.filter((f) => {
      if (cat && f.category !== cat) return false;
      if (!q) return true;
      return f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
    });
  });

  toggleAdr(id: string): void {
    this.expandedAdrId.set(this.expandedAdrId() === id ? null : id);
  }

  toggleFaq(id: string): void {
    this.expandedFaqId.set(this.expandedFaqId() === id ? null : id);
  }

  async copySnippet(id: string, code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.copiedSnippetId.set(id);
      setTimeout(() => {
        if (this.copiedSnippetId() === id) {
          this.copiedSnippetId.set(null);
        }
      }, 2000);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  }
}
