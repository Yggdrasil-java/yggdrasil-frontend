import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthoringFacade } from '../../application/authoring.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { MetadataFacade } from '../../application/metadata.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { ModelRevision, createStarterRevisionDraft } from '../../domain/revision.models';
import { InfoTipComponent } from '../components/info-tip.component';
import { TranslatePipe } from '../components/translate.pipe';

@Component({
  selector: 'ygg-models-catalog-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InfoTipComponent, TranslatePipe],
  template: `
    <!-- Clean Page Header -->
    <div class="row" style="margin-bottom: 20px; align-items: flex-end; gap: 12px; flex-wrap: wrap;">
      <div>
        <div class="row" style="gap: 8px;">
          <h1 style="margin: 0; font-size: 26px;">{{ 'catalog.title' | t }}</h1>
          <ygg-info-tip term="decisionTree" />
          <ygg-info-tip term="championChallenger" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Clique em qualquer versão para abrir o estúdio dedicado com Regras em Chips, Profiling, Diff e Go-Live.
        </p>
      </div>
      <span class="spacer"></span>
      <div class="row" style="gap: 8px; flex-wrap: wrap;">
        <label class="btn" style="cursor: pointer;">
          <span class="material-symbols-outlined" style="font-size: 16px;">upload</span>
          {{ 'catalog.importJson' | t }}
          <input type="file" accept="application/json" style="display: none;" (change)="onImportJson($event)" />
        </label>
        <a
          routerLink="/wizard"
          [queryParams]="mandatorFacade.selectedMandatorId() ? { mandatorId: mandatorFacade.selectedMandatorId(), step: 2 } : {}"
          class="btn"
        >
          <span class="material-symbols-outlined" style="font-size: 16px;">auto_fix_high</span>
          Wizard Completo
        </a>
        <button type="button" class="btn btn-primary" (click)="showCreateModal.set(true)" [disabled]="!mandatorFacade.selectedMandatorId()">
          <span class="material-symbols-outlined" style="font-size: 16px;">add</span>
          Novo Modelo
        </button>
      </div>
    </div>

    @if (importError()) {
      <div class="alert-error" style="margin-bottom: 14px;">{{ importError() }}</div>
    }
    @if (facade.error()) {
      <div class="alert-error" style="margin-bottom: 14px;">{{ facade.error() }}</div>
    }

    @if (!mandatorFacade.selectedMandatorId()) {
      <div class="card empty-hero">
        <span class="material-symbols-outlined" style="font-size: 36px; color: var(--accent);">account_tree</span>
        <h3 style="margin: 8px 0 4px;">Nenhum Mandator selecionado</h3>
        <p class="muted" style="margin: 0 0 16px; max-width: 520px;">
          Cada modelo de decisão pertence a um Mandator isolado. Use o Wizard Completo, provisione o laboratório PIX em 1 clique ou teste sem cadastro no Simulador.
        </p>
        <div class="row" style="gap: 8px; flex-wrap: wrap; justify-content: center;">
          <a routerLink="/wizard" class="btn btn-primary">Abrir Wizard Completo (7 Passos)</a>
          <button
            type="button"
            class="btn"
            [disabled]="onboardingFacade.loading()"
            (click)="onboardingFacade.provisionPixDemoScenario()"
          >
            {{ onboardingFacade.loading() ? 'Provisionando...' : 'Provisionar Cenário PIX (1 Clique)' }}
          </button>
          <a routerLink="/playground" class="btn">Simulador (Regra + JSON)</a>
        </div>
      </div>
    } @else {
      <!-- Filter Strip -->
      <div class="row" style="gap: 10px; margin-bottom: 18px; flex-wrap: wrap;">
        <div class="search-box">
          <span class="material-symbols-outlined muted" style="font-size: 17px;">search</span>
          <input
            class="search-bare"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            [placeholder]="'catalog.searchPlaceholder' | t"
          />
        </div>

        <div class="seg-mini">
          <button type="button" class="seg-mini-btn" [class.seg-mini-active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">
            {{ 'catalog.all' | t:{ count: facade.revisions().length } }}
          </button>
          <button type="button" class="seg-mini-btn" [class.seg-mini-active]="statusFilter() === 'CHAMPION'" (click)="statusFilter.set('CHAMPION')">
            {{ 'catalog.production' | t:{ count: countByStatus('CHAMPION') } }}
          </button>
          <button type="button" class="seg-mini-btn" [class.seg-mini-active]="statusFilter() === 'CHALLENGER'" (click)="statusFilter.set('CHALLENGER')">
            {{ 'catalog.editing' | t:{ count: countByStatus('CHALLENGER') + countByStatus('PENDING_APPROVAL') } }}
          </button>
        </div>
      </div>

      <!-- Clean Model Cards Gallery -->
      <div class="catalog-grid">
        @for (rev of filteredRevisions(); track rev.id) {
          <article class="card model-card" (click)="openWorkspace(rev)">
            <div class="row" style="align-items: flex-start; justify-content: space-between; margin-bottom: 12px;">
              <div class="row" style="gap: 12px; min-width: 0;">
                <div class="model-icon" [class.model-icon-prod]="rev.status === 'CHAMPION'">
                  <span class="material-symbols-outlined" aria-hidden="true">
                    {{ rev.status === 'CHAMPION' ? 'verified_user' : 'schema' }}
                  </span>
                </div>
                <div style="min-width: 0;">
                  <h3 class="model-title">{{ rev.name }}</h3>
                  <div class="mono muted" style="font-size: 12px;">{{ rev.key }} · v{{ rev.version }}</div>
                </div>
              </div>
              <span
                class="badge mono"
                [class.badge-champion]="rev.status === 'CHAMPION'"
                [class.badge-challenger]="rev.status === 'CHALLENGER'"
                [class.badge-info]="rev.status === 'PENDING_APPROVAL'"
                [class.badge-archived]="rev.status === 'ARCHIVED'"
              >
                {{ rev.status === 'CHAMPION' ? 'PRODUÇÃO' : (rev.status === 'CHALLENGER' ? 'CHALLENGER' : rev.status) }}
              </span>
            </div>

            <p class="muted model-desc">
              {{ rev.description || 'Modelo versionado com regras, profiling em RAM e governança Champion/Challenger.' }}
            </p>

            <div class="metrics-strip">
              <div class="metric-item">
                <span class="muted metric-lbl">{{ 'catalog.roots' | t }}</span>
                <strong class="mono metric-val">{{ rev.attributes.length }}</strong>
              </div>
              <div class="metric-item">
                <span class="muted metric-lbl">{{ 'catalog.branches' | t }}</span>
                <strong class="mono metric-val">{{ rev.rules.length + rev.finalRules.length }}</strong>
              </div>
              <div class="metric-item">
                <span class="muted metric-lbl">{{ 'catalog.fruits' | t }}</span>
                <strong class="mono metric-val">{{ rev.decisions.length }}</strong>
              </div>
              <div class="metric-item">
                <span class="muted metric-lbl">{{ 'catalog.profiling' | t }}</span>
                <strong class="mono metric-val" style="color: var(--success);">{{ rev.counters.length + rev.precedents.length }}</strong>
              </div>
            </div>

            <footer class="model-footer" (click)="$event.stopPropagation()">
              <span class="muted mono" style="font-size: 11.5px;">{{ rev.executionStrategy }}</span>
              <div class="row" style="gap: 6px;">
                <button type="button" class="btn btn-xs" (click)="simulate(rev)">
                  <span class="material-symbols-outlined" style="font-size: 15px;">play_arrow</span>
                  Simular
                </button>
                <button
                  type="button"
                  class="btn btn-xs"
                  [class.btn-primary]="rev.status === 'CHALLENGER' || rev.status === 'PENDING_APPROVAL'"
                  (click)="openWorkspace(rev)"
                >
                  Abrir Modelo →
                </button>
              </div>
            </footer>
          </article>
        } @empty {
          <div class="card empty-hero" style="grid-column: 1 / -1;">
            <span class="material-symbols-outlined muted" style="font-size: 32px;">folder_open</span>
            <h3 style="margin: 8px 0 4px;">Nenhum modelo encontrado</h3>
            <p class="muted" style="margin: 0 0 14px;">Crie seu primeiro modelo agora ou use o Wizard Completo.</p>
            <div class="row" style="gap: 8px;">
              <button type="button" class="btn btn-primary" (click)="showCreateModal.set(true)">+ Criar Novo Modelo</button>
              <a routerLink="/wizard" class="btn">Wizard Completo</a>
            </div>
          </div>
        }
      </div>
    }

    <!-- Clean Create Model Modal -->
    @if (showCreateModal()) {
      <div class="modal-backdrop" (click)="showCreateModal.set(false)"></div>
      <div class="modal-card card" role="dialog" aria-label="Criar Novo Modelo">
        <div class="row" style="justify-content: space-between; margin-bottom: 14px;">
          <h3 style="margin: 0; font-size: 17px;">Criar Novo Modelo (Challenger v1)</h3>
          <button type="button" class="btn btn-xs" (click)="showCreateModal.set(false)">✕</button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div>
            <label class="field-label">Model Key (slug único) *</label>
            <input class="input mono" [(ngModel)]="newModelKey" placeholder="ex.: pix.fraud ou card.auth" />
          </div>
          <div>
            <label class="field-label">Nome do Modelo *</label>
            <input class="input" [(ngModel)]="newModelName" placeholder="ex.: Antifraude PIX" />
          </div>
          <div class="row" style="justify-content: flex-end; gap: 8px; margin-top: 6px;">
            <button type="button" class="btn" (click)="showCreateModal.set(false)">Cancelar</button>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="!newModelKey.trim() || !newModelName.trim()"
              (click)="createNewModel()"
            >
              Criar &amp; Abrir Estúdio →
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .search-box {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 0 12px;
      height: 36px;
      min-width: 260px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }
    .search-bare {
      border: none;
      background: transparent;
      color: var(--text-primary);
      font-size: 13px;
      outline: none;
      width: 100%;
    }
    .seg-mini {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      border-radius: 9px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .seg-mini-btn {
      padding: 5px 11px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .seg-mini-active {
      background: var(--bg-surface);
      color: var(--text-primary);
      box-shadow: var(--shadow-sm);
    }
    .catalog-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .model-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      cursor: pointer;
      transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .model-card:hover {
      transform: translateY(-2px);
      border-color: var(--accent);
      box-shadow: var(--shadow-md);
    }
    .model-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .model-icon-prod {
      background: var(--accent-soft);
      border-color: var(--accent);
      color: var(--accent);
    }
    .model-title {
      margin: 0;
      font-size: 16px;
      font-family: var(--font-display);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .model-desc {
      margin: 0 0 14px;
      font-size: 13px;
      line-height: 1.5;
    }
    .metrics-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      margin-bottom: 14px;
    }
    .metric-item {
      display: flex;
      flex-direction: column;
    }
    .metric-lbl {
      font-size: 11px;
    }
    .metric-val {
      font-size: 15px;
    }
    .model-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 10px;
      border-top: 1px solid var(--border-subtle);
    }
    .empty-hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 44px 20px;
    }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(9, 14, 12, 0.48);
      backdrop-filter: blur(2px);
      z-index: 90;
    }
    .modal-card {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: min(460px, 92vw);
      z-index: 95;
      box-shadow: var(--shadow-md);
    }
    .field-label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    @media (max-width: 900px) {
      .catalog-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class ModelsCatalogPage {
  private readonly router = inject(Router);
  readonly facade = inject(AuthoringFacade);
  readonly mandatorFacade = inject(MandatorFacade);
  readonly metadataFacade = inject(MetadataFacade);
  readonly onboardingFacade = inject(OnboardingFacade);

  readonly search = signal('');
  readonly statusFilter = signal<'ALL' | 'CHAMPION' | 'CHALLENGER'>('ALL');
  readonly showCreateModal = signal(false);
  readonly importError = signal<string | null>(null);

  newModelKey = 'pix.fraud';
  newModelName = 'Antifraude PIX';

  readonly filteredRevisions = computed(() => {
    const q = this.search().trim().toLowerCase();
    const filter = this.statusFilter();
    return this.facade.revisions().filter((rev) => {
      if (filter === 'CHAMPION' && rev.status !== 'CHAMPION') return false;
      if (filter === 'CHALLENGER' && rev.status !== 'CHALLENGER' && rev.status !== 'PENDING_APPROVAL') return false;
      if (!q) return true;
      return (
        rev.name.toLowerCase().includes(q) ||
        rev.key.toLowerCase().includes(q) ||
        rev.id.toLowerCase().includes(q)
      );
    });
  });

  constructor() {
    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      if (mandatorId) {
        void this.facade.loadRevisions(mandatorId);
      }
    });
  }

  countByStatus(status: string): number {
    return this.facade.revisions().filter((r) => r.status === status).length;
  }

  openWorkspace(rev: ModelRevision): void {
    this.facade.selectRevision(rev);
    void this.router.navigate(['/models', rev.id]);
  }

  simulate(rev: ModelRevision): void {
    void this.router.navigate(['/playground'], {
      queryParams: { revisionId: rev.id, mode: 'PLAYGROUND' },
    });
  }

  async createNewModel(): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    const decisions = this.metadataFacade.metadata()?.defaultFraudDecisions ?? [];
    const draft = createStarterRevisionDraft(mandatorId, this.newModelKey.trim(), this.newModelName.trim(), decisions);
    await this.facade.createChallenger(mandatorId, draft);
    this.showCreateModal.set(false);
    const created = this.facade.selectedRevision();
    if (created) {
      void this.router.navigate(['/models', created.id]);
    }
  }

  async onImportJson(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    this.importError.set(null);
    try {
      const parsed = JSON.parse(await file.text()) as ModelRevision;
      await this.facade.createChallenger(mandatorId, {
        ...parsed,
        id: '',
        mandatorId,
        status: 'CHALLENGER',
      });
      const created = this.facade.selectedRevision();
      if (created) {
        void this.router.navigate(['/models', created.id]);
      }
    } catch {
      this.importError.set('Arquivo JSON inválido ou fora do contrato de ModelRevision.');
    }
  }
}
