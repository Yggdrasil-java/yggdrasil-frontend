import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthoringFacade } from '../../application/authoring.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { MetadataFacade } from '../../application/metadata.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { ScaleFacade } from '../../application/scale.facade';
import { createDefaultConditionGroup, createDefaultConditionLeaf } from '../../domain/condition.models';
import {
  CounterDefinition,
  ModelRevision,
  PrecedentDefinition,
  createStarterRevisionDraft,
  isRevisionEditable,
} from '../../domain/revision.models';
import { ConditionTreeBuilderComponent } from '../components/condition-tree-builder.component';
import { RevisionDiffViewerComponent } from '../components/revision-diff-viewer.component';
import { RuleChipStudioComponent } from '../components/rule-chip-studio.component';
import { InfoTipComponent } from '../components/info-tip.component';
import { TranslatePipe } from '../components/translate.pipe';

type AuthoringTab = 'RULES' | 'FINAL_RULES' | 'COUNTERS' | 'PRECEDENTS' | 'SCHEMA' | 'DIFF' | 'GOVERNANCE';

@Component({
  selector: 'ygg-revisions-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConditionTreeBuilderComponent, RevisionDiffViewerComponent, RuleChipStudioComponent, InfoTipComponent, TranslatePipe],
  template: `
    <!-- Focused Model Workspace Header (when drilling into /models/:revisionId) -->
    @if (focusedModelWorkspace()) {
      <div class="row" style="margin-bottom: 14px; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
        <div class="row" style="gap: 8px; flex-wrap: wrap;">
          <a routerLink="/models" class="btn btn-xs">← Modelos</a>
          <span class="muted">/</span>
          @if (facade.selectedRevision(); as cur) {
            <span class="mono" style="font-weight: 700; font-size: 13px;">{{ cur.key }}</span>
            <span class="muted">/</span>
            <select
              class="select mono"
              style="width: auto; min-width: 210px;"
              [ngModel]="cur.id"
              (ngModelChange)="switchWorkspaceRevision($event)"
            >
              @for (item of facade.revisions(); track item.id) {
                <option [value]="item.id">{{ item.key }} · v{{ item.version }} [{{ item.status }}]</option>
              }
            </select>
          }
        </div>
        <div class="row" style="gap: 6px;">
          <a routerLink="/rule-builder" class="btn btn-xs">+ Criador Guiado</a>
          <a routerLink="/wizard" class="btn btn-xs">Wizard Completo</a>
        </div>
      </div>
    } @else {
    <!-- Stitch Page Heading + Catalog Filter Bar -->
    <div class="row" style="margin-bottom: 16px; align-items: flex-end; gap: 12px;">
      <div>
        <div class="row" style="gap: 8px;">
          <h1 style="margin: 0; font-size: 24px;">{{ 'catalog.title' | t }}</h1>
          <ygg-info-tip term="decisionTree" />
          <ygg-info-tip term="championChallenger" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          {{ 'catalog.subtitle' | t }}
        </p>
      </div>
      <span class="spacer"></span>
      <div class="row" style="gap: 8px;">
        <div class="seg-mini">
          <button type="button" class="seg-mini-btn" [class.seg-mini-active]="layoutMode() === 'CATALOG'" (click)="layoutMode.set('CATALOG')">
            <span class="material-symbols-outlined" style="font-size: 16px;">grid_view</span>
            {{ 'catalog.viewCards' | t }}
          </button>
          <button type="button" class="seg-mini-btn" [class.seg-mini-active]="layoutMode() === 'STUDIO'" (click)="layoutMode.set('STUDIO')">
            <span class="material-symbols-outlined" style="font-size: 16px;">edit_note</span>
            {{ 'catalog.viewStudio' | t }}
          </button>
        </div>
        <label class="btn" style="cursor: pointer;">
          <span class="material-symbols-outlined" style="font-size: 16px;">upload</span>
          {{ 'catalog.importJson' | t }}
          <input type="file" accept="application/json" style="display: none;" (change)="onImportJson($event)" />
        </label>
      </div>
    </div>

    <!-- Quick Create Bar -->
    <div class="card" style="margin-bottom: 16px; padding: 12px 16px;">
      <div class="row" style="gap: 8px; flex-wrap: wrap;">
        <input class="input" style="max-width: 240px;" [ngModel]="catalogSearch()" (ngModelChange)="catalogSearch.set($event)" [placeholder]="'catalog.searchPlaceholder' | t" />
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
        <span class="spacer"></span>
        <input class="input mono" style="width: 155px;" [(ngModel)]="newModelKey" placeholder="chave (ex: pix.fraud)" />
        <input class="input" style="width: 170px;" [(ngModel)]="newModelName" placeholder="nome da árvore" />
        <button
          class="btn btn-primary"
          type="button"
          (click)="createNewChallenger()"
          [disabled]="!mandatorFacade.selectedMandatorId() || !newModelKey.trim() || !newModelName.trim()"
        >
          <span class="material-symbols-outlined" style="font-size: 16px;">add</span>
          {{ 'header.newTree' | t }}
        </button>
      </div>
    </div>
    }

    @if (importError) {
      <div class="alert-error" style="margin-bottom: 12px;">{{ importError }}</div>
    }
    @if (facade.error()) {
      <div class="alert-error" style="margin-bottom: 12px;">{{ facade.error() }}</div>
    }
    @if (facade.feedback()) {
      <div class="alert-success" style="margin-bottom: 12px;">{{ facade.feedback() }}</div>
    }

    @if (!mandatorFacade.selectedMandatorId()) {
      <div class="card" style="margin-bottom: 16px; display: flex; flex-direction: column; gap: 10px;">
        <div style="font-weight: 700; font-size: 15px;">Selecione ou crie um Mandator para gerenciar modelos salvos</div>
        <div class="muted" style="font-size: 13px;">
          Cada árvore/revisão pertence a um Mandator (tenant). Você pode provisionar o cenário PIX completo em 1 clique, cadastrar um Mandator ou testar regras sem cadastro direto no Simulador.
        </div>
        <div class="row" style="gap: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="onboardingFacade.loading()"
            (click)="onboardingFacade.provisionPixDemoScenario()"
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">bolt</span>
            {{ onboardingFacade.loading() ? 'Provisionando...' : 'Provisionar Cenário PIX (1 Clique)' }}
          </button>
          <a routerLink="/mandators" class="btn">Gerenciar Mandators</a>
          <a routerLink="/playground" class="btn">Testar Regra + JSON (Sem Mandator)</a>
        </div>
      </div>
    }

    <!-- STITCH CATALOG CARDS GRID -->
    @if (layoutMode() === 'CATALOG') {
      <div class="grid-2" style="margin-bottom: 16px;">
        @for (rev of filteredCatalogRevisions(); track rev.id) {
          <article class="card catalog-card">
            <div>
              <header class="row" style="align-items: flex-start; justify-content: space-between; margin-bottom: 12px;">
                <div class="row" style="gap: 12px;">
                  <div class="catalog-icon" [class.catalog-icon-prod]="rev.status === 'CHAMPION'">
                    <span class="material-symbols-outlined" aria-hidden="true">
                      {{ rev.status === 'CHAMPION' ? 'verified_user' : 'park' }}
                    </span>
                  </div>
                  <div>
                    <h3 style="margin: 0; font-size: 17px;">{{ rev.name }}</h3>
                    <div class="mono muted" style="font-size: 12px;">id: {{ rev.key }} · {{ rev.id }}</div>
                  </div>
                </div>
                <span
                  class="badge"
                  [class.badge-champion]="rev.status === 'CHAMPION'"
                  [class.badge-challenger]="rev.status === 'CHALLENGER'"
                  [class.badge-info]="rev.status === 'PENDING_APPROVAL'"
                  [class.badge-archived]="rev.status === 'ARCHIVED'"
                >
                  v{{ rev.version }} · {{ rev.status === 'CHAMPION' ? 'Produção' : (rev.status === 'CHALLENGER' ? 'Em edição' : rev.status) }}
                </span>
              </header>

              <p class="muted" style="margin: 0 0 14px 0; font-size: 13.5px;">
                {{ rev.description || 'Árvore de decisão configurada com regras, profiling comportamental e governança Champion/Challenger.' }}
              </p>

              <!-- Stitch 4-Metric Tree Preview Bar -->
              <div class="tree-stats-bar">
                <div>
                  <span class="muted" style="font-size: 11.5px; display: block;">{{ 'catalog.roots' | t }}</span>
                  <strong class="mono" style="font-size: 15px;">{{ rev.attributes.length }}</strong>
                </div>
                <div>
                  <span class="muted" style="font-size: 11.5px; display: block;">{{ 'catalog.branches' | t }}</span>
                  <strong class="mono" style="font-size: 15px;">{{ rev.rules.length + rev.finalRules.length }}</strong>
                </div>
                <div>
                  <span class="muted" style="font-size: 11.5px; display: block;">{{ 'catalog.fruits' | t }}</span>
                  <strong class="mono" style="font-size: 15px;">{{ rev.decisions.length }}</strong>
                </div>
                <div>
                  <span class="muted" style="font-size: 11.5px; display: block;">{{ 'catalog.profiling' | t }}</span>
                  <strong class="mono" style="font-size: 15px; color: var(--success);">{{ rev.counters.length + rev.precedents.length }}</strong>
                </div>
              </div>
            </div>

            <footer class="catalog-footer">
              <span class="muted mono" style="font-size: 12px;">{{ rev.executionStrategy }}</span>
              <div class="row" style="gap: 6px;">
                <button
                  class="btn"
                  type="button"
                  (click)="simulateRevision(rev)"
                  title="Abrir esta revisão diretamente no Simulador"
                >
                  <span class="material-symbols-outlined" style="font-size: 16px;">play_arrow</span>
                  <span>Simular</span>
                </button>
                <button
                  class="btn"
                  [class.btn-primary]="rev.status === 'CHALLENGER' || rev.status === 'PENDING_APPROVAL'"
                  type="button"
                  (click)="openInStudio(rev)"
                >
                  <span>{{ (rev.status === 'CHAMPION' ? 'catalog.inspect' : 'catalog.openTree') | t }}</span>
                  <span class="material-symbols-outlined" style="font-size: 16px;">arrow_forward</span>
                </button>
              </div>
            </footer>
          </article>
        } @empty {
          <div class="card muted" style="grid-column: 1 / -1; text-align: center; padding: 36px;">
            {{ 'catalog.empty' | t }}
          </div>
        }
      </div>
    }

    @if (layoutMode() === 'STUDIO') {
    <div [style.display]="focusedModelWorkspace() ? 'block' : 'grid'" style="grid-template-columns: 300px minmax(0, 1fr); gap: 16px; align-items: start;">
      <!-- Sidebar: Revisions List (hidden in focused /models/:revisionId drill-down) -->
      @if (!focusedModelWorkspace()) {
      <div class="card">
        <h3 style="margin-top: 0;">Revisões ({{ facade.revisions().length }})</h3>
        @for (rev of facade.revisions(); track rev.id) {
          <div
            class="rev-item"
            [class.rev-active]="facade.selectedRevision()?.id === rev.id"
            (click)="facade.selectRevision(rev)"
          >
            <div class="row">
              <strong class="mono">{{ rev.key }}</strong>
              <span class="spacer"></span>
              <span
                class="badge"
                [class.badge-champion]="rev.status === 'CHAMPION'"
                [class.badge-challenger]="rev.status === 'CHALLENGER'"
                [class.badge-info]="rev.status === 'PENDING_APPROVAL'"
                [class.badge-archived]="rev.status === 'ARCHIVED'"
              >
                {{ rev.status }}
              </span>
            </div>
            <div class="muted" style="font-size: 12px; margin-top: 4px;">
              v{{ rev.version }} · {{ rev.name }}
            </div>
            <div class="muted mono" style="font-size: 11px; margin-top: 3px;">
              {{ rev.rules.length }} regras · {{ rev.finalRules.length }} final · {{ rev.counters.length }} counters · {{ rev.precedents.length }} prec
            </div>
          </div>
        } @empty {
          <p class="muted">Nenhuma revisão encontrada para este mandator.</p>
        }
      </div>
      }

      <!-- Main Editor Area -->
      @if (facade.selectedRevision(); as rev) {
        <div class="card" style="display: grid; gap: 14px;">
          <!-- Revision Header Actions -->
          <div class="row">
            <div>
              <h3 style="margin: 0;">{{ rev.name }} <span class="muted mono">(v{{ rev.version }})</span></h3>
              <span class="muted mono" style="font-size: 12px;">{{ rev.id }} · {{ rev.key }}</span>
            </div>
            <span class="spacer"></span>
            <button class="btn" type="button" (click)="simulateRevision(rev)">
              <span class="material-symbols-outlined" style="font-size: 16px;">play_arrow</span>
              Simular
            </button>
            <button class="btn" type="button" (click)="exportJson(rev)">Exportar JSON</button>
            <button class="btn" type="button" (click)="facade.validateSelected()">Validar</button>
            <button class="btn" type="button" (click)="facade.cloneSelected()">Clonar p/ Challenger</button>
            @if (isEditable()) {
              <button class="btn btn-primary" type="button" (click)="facade.saveSelected()">Salvar</button>
              <button class="btn btn-primary" type="button" [disabled]="facade.loadingDiff()" (click)="facade.openPreGoLiveReview()">
                {{ dualControlEnabled() ? 'Revisar & Solicitar 4-Olhos' : 'Revisar & Go-Live' }}
              </button>
            } @else if (rev.status === 'PENDING_APPROVAL') {
              <button class="btn" type="button" [disabled]="facade.loadingDiff()" (click)="facade.openPreGoLiveReview()">
                Revisar Diff
              </button>
              <button class="btn btn-primary" type="button" (click)="facade.approvePromotionSelected()">
                Aprovar Promoção (4-olhos)
              </button>
              <button class="btn btn-danger" type="button" (click)="facade.rejectPromotionSelected()">
                Rejeitar
              </button>
            } @else if (rev.status === 'ARCHIVED') {
              <button class="btn" type="button" (click)="facade.rollbackSelected()">Rollback p/ esta versao</button>
            }
          </div>

          <!-- Pre-Go-Live Change Report Gate (Safer Payments Style) -->
          @if (facade.preGoLiveReview(); as review) {
            <div class="golive-panel">
              <div class="row" style="margin-bottom: 10px;">
                <div>
                  <span class="badge badge-challenger">PRE-GO-LIVE CHANGE REPORT</span>
                  <strong style="margin-left: 8px;">Confirmacao antes de promover para CHAMPION</strong>
                </div>
                <span class="spacer"></span>
                <button class="btn" type="button" (click)="facade.closePreGoLiveReview()">Cancelar</button>
                @if (rev.status === 'PENDING_APPROVAL') {
                  <button
                    class="btn btn-primary"
                    type="button"
                    [disabled]="!review.readyForGoLive"
                    (click)="facade.approvePromotionSelected()"
                  >
                    Aprovar Go-Live (4-olhos)
                  </button>
                } @else if (dualControlEnabled()) {
                  <button
                    class="btn btn-primary"
                    type="button"
                    [disabled]="!review.readyForGoLive"
                    (click)="facade.requestPromotionSelected()"
                  >
                    Solicitar Aprovacao (4-olhos)
                  </button>
                } @else {
                  <button
                    class="btn btn-primary"
                    type="button"
                    [disabled]="!review.readyForGoLive"
                    (click)="facade.promoteSelected()"
                  >
                    Confirmar Go-Live (Promover)
                  </button>
                }
              </div>

              @if (review.warnings.length > 0) {
                <div class="warn-box" style="margin-bottom: 10px;">
                  <strong>Avisos operacionais:</strong>
                  <ul style="margin: 4px 0 0; padding-left: 18px;">
                    @for (warn of review.warnings; track $index) {
                      <li>{{ warn }}</li>
                    }
                  </ul>
                </div>
              }

              <ygg-revision-diff-viewer [report]="review.diffReport" />
            </div>
          }

          @if (facade.validationResult(); as vr) {
            @if (vr.errors.length === 0) {
              <div class="alert-success">Revisao 100% valida e pronta para promocao!</div>
            } @else {
              <div class="alert-error">
                <strong>{{ vr.errors.length }} erro(s) de validacao:</strong>
                <ul style="margin: 6px 0 0; padding-left: 18px;">
                  @for (err of vr.errors; track $index) {
                    <li><span class="mono">{{ err.path }}</span>: {{ err.message }}</li>
                  }
                </ul>
              </div>
            }
          }

          <!-- Authoring Tabs -->
          <div class="tabs-bar">
            <button class="tab-btn" [class.tab-active]="activeTab() === 'RULES'" type="button" (click)="activeTab.set('RULES')">
              Regras ({{ rev.rules.length }})
            </button>
            <button class="tab-btn" [class.tab-active]="activeTab() === 'FINAL_RULES'" type="button" (click)="activeTab.set('FINAL_RULES')">
              Final Rules ({{ rev.finalRules.length }})
              <ygg-info-tip term="finalRules" />
            </button>
            <button class="tab-btn" [class.tab-active]="activeTab() === 'COUNTERS'" type="button" (click)="activeTab.set('COUNTERS')">
              Counters ({{ rev.counters.length }})
              <ygg-info-tip term="counters" />
            </button>
            <button class="tab-btn" [class.tab-active]="activeTab() === 'PRECEDENTS'" type="button" (click)="activeTab.set('PRECEDENTS')">
              Precedents ({{ rev.precedents.length }})
              <ygg-info-tip term="precedents" />
            </button>
            <button class="tab-btn" [class.tab-active]="activeTab() === 'SCHEMA'" type="button" (click)="activeTab.set('SCHEMA')">
              Atributos &amp; Decisões ({{ rev.attributes.length }}/{{ rev.decisions.length }})
            </button>
            <button class="tab-btn" [class.tab-active]="activeTab() === 'DIFF'" type="button" (click)="openDiffTab()">
              Comparar (Diff)
            </button>
            <button class="tab-btn" [class.tab-active]="activeTab() === 'GOVERNANCE'" type="button" (click)="activeTab.set('GOVERNANCE')">
              Governança ({{ facade.governanceAudit().length }})
              <ygg-info-tip term="liveShadow" align="right" />
            </button>
          </div>

          <!-- TAB 1: STANDARD RULES (Rule Chips + Slide-Over Drawer Studio) -->
          @if (activeTab() === 'RULES') {
            <ygg-rule-chip-studio
              [rules]="rev.rules"
              [decisions]="rev.decisions"
              [fieldSuggestions]="fieldSuggestions()"
              [editable]="isEditable()"
            />
          }

          <!-- TAB 2: FINAL RULES -->
          @if (activeTab() === 'FINAL_RULES') {
            <div class="row">
              <div>
                <h4 style="margin: 0;">Final Rules ({{ rev.finalRules.length }})</h4>
                <span class="muted" style="font-size: 12px;">
                  Avaliadas apos o score final sobre <code class="mono">_score</code>, <code class="mono">_matchedRuleCount</code>, <code class="mono">_decision</code> e <code class="mono">_reasonCodes</code>.
                </span>
              </div>
              <span class="spacer"></span>
              @if (isEditable()) {
                <button class="btn" type="button" (click)="addFinalRule(rev)">+ Adicionar Final Rule</button>
              }
            </div>

            @for (finalRule of rev.finalRules; track $index) {
              <div class="rule-card">
                <div class="row" style="margin-bottom: 10px;">
                  <input class="input mono" style="width: 150px;" [(ngModel)]="finalRule.id" [disabled]="!isEditable()" placeholder="final-id" />
                  <input class="input" style="flex: 1;" [(ngModel)]="finalRule.name" [disabled]="!isEditable()" placeholder="Nome da final rule" />
                  <label class="row" style="font-size: 12px;">
                    <input type="checkbox" [(ngModel)]="finalRule.enabled" [disabled]="!isEditable()" />
                    Ativa
                  </label>
                  <input class="input" type="number" style="width: 80px;" [(ngModel)]="finalRule.priority" [disabled]="!isEditable()" title="Prioridade" />
                  <input class="input mono" style="width: 120px;" [(ngModel)]="finalRule.decision" [disabled]="!isEditable()" placeholder="Decisao" />
                  <input
                    class="input mono"
                    style="width: 180px;"
                    [ngModel]="joinCsv(finalRule.reasonCodes)"
                    (ngModelChange)="finalRule.reasonCodes = splitCsv($event)"
                    [disabled]="!isEditable()"
                    placeholder="Reason codes"
                  />
                  @if (isEditable()) {
                    <button class="btn btn-danger" type="button" (click)="rev.finalRules.splice($index, 1)">Excluir</button>
                  }
                </div>

                <ygg-condition-tree-builder
                  [node]="finalRule.condition"
                  (nodeChange)="finalRule.condition = $event"
                  [readonly]="!isEditable()"
                  [fieldSuggestions]="finalRuleSuggestions()"
                />
              </div>
            } @empty {
              <p class="muted">Nenhuma Final Rule definida.</p>
            }
          }

          <!-- TAB 3: COUNTERS -->
          @if (activeTab() === 'COUNTERS') {
            <div class="row">
              <div>
                <h4 style="margin: 0;">Counters de Velocidade &amp; Agregacao ({{ rev.counters.length }})</h4>
                <span class="muted" style="font-size: 12px;">
                  Expostos como fatos derivados (ex.: <code class="mono">counter.card_tx_10m</code>) com suporte a indices compostos.
                </span>
              </div>
              <span class="spacer"></span>
              @if (isEditable()) {
                <button class="btn" type="button" (click)="addCounter(rev)">+ Adicionar Counter</button>
              }
            </div>

            @for (counter of rev.counters; track $index) {
              <div class="rule-card">
                <div class="grid-3" style="margin-bottom: 10px;">
                  <label>
                    <span class="muted" style="font-size: 11.5px;">Nome do Atributo Derivado</span>
                    <input class="input mono" [(ngModel)]="counter.name" [disabled]="!isEditable()" placeholder="counter.card_sum_24h" />
                  </label>
                  <label>
                    <span class="muted" style="font-size: 11.5px;">Index Fields (composto por virgula)</span>
                    <input
                      class="input mono"
                      [ngModel]="joinCsv(counter.indexFields)"
                      (ngModelChange)="counter.indexFields = splitCsv($event)"
                      [disabled]="!isEditable()"
                      placeholder="card.id, merchant.id"
                    />
                  </label>
                  <label>
                    <span class="muted" style="font-size: 11.5px;">Agregacao</span>
                    <select class="select mono" [(ngModel)]="counter.aggregation" [disabled]="!isEditable()">
                      @for (agg of counterAggregations(); track agg) {
                        <option [value]="agg">{{ agg }}</option>
                      }
                    </select>
                  </label>
                </div>

                <div class="row" style="margin-bottom: 10px;">
                  <label style="flex: 1;">
                    <span class="muted" style="font-size: 11.5px;">Value Field (opcional p/ COUNT)</span>
                    <input class="input mono" [(ngModel)]="counter.valueField" [disabled]="!isEditable()" placeholder="amount" />
                  </label>
                  <label style="width: 150px;">
                    <span class="muted" style="font-size: 11.5px;">Janela (segundos)</span>
                    <input class="input mono" type="number" min="1" [(ngModel)]="counter.windowSeconds" [disabled]="!isEditable()" />
                  </label>
                  @if (isEditable()) {
                    <div class="row" style="gap: 4px; margin-top: 18px;">
                      <button class="btn btn-xs mono" type="button" (click)="counter.windowSeconds = 600">10m</button>
                      <button class="btn btn-xs mono" type="button" (click)="counter.windowSeconds = 3600">1h</button>
                      <button class="btn btn-xs mono" type="button" (click)="counter.windowSeconds = 86400">24h</button>
                      <button class="btn btn-xs mono" type="button" (click)="counter.windowSeconds = 7776000">90d</button>
                    </div>
                  }
                  <label class="row" style="margin-top: 18px;">
                    <input type="checkbox" [(ngModel)]="counter.includeCurrentEvent" [disabled]="!isEditable()" />
                    <span>Incluir evento atual</span>
                  </label>
                  @if (isEditable()) {
                    <button class="btn btn-xs" type="button" style="margin-top: 18px;" (click)="toggleCounterFilter(counter)">
                      {{ counter.filter ? 'Remover Filtro' : '+ Filtro Opcional' }}
                    </button>
                    <button class="btn btn-xs" type="button" style="margin-top: 18px;" title="Duplicar Counter" (click)="duplicateCounter(rev, counter)">
                      <span class="material-symbols-outlined" style="font-size: 14px;">content_copy</span>
                    </button>
                    <button class="btn btn-danger btn-xs" type="button" style="margin-top: 18px;" (click)="rev.counters.splice($index, 1)">
                      Excluir
                    </button>
                  }
                </div>

                @if (counter.filter) {
                  <ygg-condition-tree-builder
                    [node]="counter.filter"
                    (nodeChange)="counter.filter = $event"
                    [readonly]="!isEditable()"
                    [fieldSuggestions]="fieldSuggestions()"
                  />
                }
              </div>
            } @empty {
              <p class="muted">Nenhum counter configurado nesta revisao.</p>
            }
          }

          <!-- TAB 4: PRECEDENTS -->
          @if (activeTab() === 'PRECEDENTS') {
            <div class="row">
              <div>
                <h4 style="margin: 0;">Precedents Comportamentais ({{ rev.precedents.length }})</h4>
                <span class="muted" style="font-size: 12px;">
                  Compara o evento atual com o evento anterior da mesma entidade (ex.: velocidade geografica / viagem impossivel).
                </span>
              </div>
              <span class="spacer"></span>
              @if (isEditable()) {
                <button class="btn" type="button" (click)="addPrecedent(rev)">+ Adicionar Precedent</button>
              }
            </div>

            @for (prec of rev.precedents; track $index) {
              <div class="rule-card">
                <div class="grid-3" style="margin-bottom: 10px;">
                  <label>
                    <span class="muted" style="font-size: 11.5px;">Nome do Atributo Derivado</span>
                    <input class="input mono" [(ngModel)]="prec.name" [disabled]="!isEditable()" placeholder="precedent.geo_speed_kmh" />
                  </label>
                  <label>
                    <span class="muted" style="font-size: 11.5px;">Index Fields (virgula)</span>
                    <input
                      class="input mono"
                      [ngModel]="joinCsv(prec.indexFields)"
                      (ngModelChange)="prec.indexFields = splitCsv($event)"
                      [disabled]="!isEditable()"
                      placeholder="card.id"
                    />
                  </label>
                  <label>
                    <span class="muted" style="font-size: 11.5px;">Operacao</span>
                    <select class="select mono" [(ngModel)]="prec.operation" [disabled]="!isEditable()">
                      @for (op of precedentOperations(); track op) {
                        <option [value]="op">{{ op }}</option>
                      }
                    </select>
                  </label>
                </div>

                <div class="row">
                  <label style="flex: 1;">
                    <span class="muted" style="font-size: 11.5px;">Target Field</span>
                    <input class="input mono" [(ngModel)]="prec.targetField" [disabled]="!isEditable()" placeholder="device.location" />
                  </label>
                  <label style="width: 180px;">
                    <span class="muted" style="font-size: 11.5px;">Max Lookback (segundos)</span>
                    <input class="input mono" type="number" [(ngModel)]="prec.maxLookbackSeconds" [disabled]="!isEditable()" placeholder="86400" />
                  </label>
                  @if (isEditable()) {
                    <button class="btn" type="button" style="margin-top: 18px;" (click)="togglePrecedentFilter(prec)">
                      {{ prec.filter ? 'Remover Filtro' : '+ Filtro Opcional' }}
                    </button>
                    <button class="btn btn-danger" type="button" style="margin-top: 18px;" (click)="rev.precedents.splice($index, 1)">
                      Excluir
                    </button>
                  }
                </div>

                @if (prec.filter) {
                  <div style="margin-top: 10px;">
                    <ygg-condition-tree-builder
                      [node]="prec.filter"
                      (nodeChange)="prec.filter = $event"
                      [readonly]="!isEditable()"
                      [fieldSuggestions]="fieldSuggestions()"
                    />
                  </div>
                }
              </div>
            } @empty {
              <p class="muted">Nenhum precedent configurado nesta revisao.</p>
            }
          }

          <!-- TAB 5: SCHEMA (ATTRIBUTES & DECISIONS & EXECUTION STRATEGY) -->
          @if (activeTab() === 'SCHEMA') {
            <div class="grid-3">
              <label>
                <span class="muted">Estrategia de Execucao</span>
                <select class="select mono" [(ngModel)]="rev.executionStrategy" [disabled]="!isEditable()">
                  <option value="ALL_MATCHES">ALL_MATCHES</option>
                  <option value="FIRST_MATCH">FIRST_MATCH</option>
                </select>
              </label>
              <label>
                <span class="muted">Decisao Padrao (Fallback)</span>
                <input class="input mono" [(ngModel)]="rev.defaultDecision" [disabled]="!isEditable()" />
              </label>
              <label>
                <span class="muted">Descricao</span>
                <input class="input" [(ngModel)]="rev.description" [disabled]="!isEditable()" />
              </label>
            </div>

            <div class="row" style="margin-top: 6px;">
              <h4 style="margin: 0;">Catalogo de Atributos ({{ rev.attributes.length }})</h4>
              <span class="spacer"></span>
              @if (isEditable()) {
                <button class="btn" type="button" (click)="addAttribute(rev)">+ Atributo</button>
              }
            </div>
            @for (attr of rev.attributes; track $index) {
              <div class="row">
                <input class="input mono" style="width: 170px;" [(ngModel)]="attr.name" [disabled]="!isEditable()" placeholder="card.bin" />
                <input class="input" style="flex: 1;" [(ngModel)]="attr.label" [disabled]="!isEditable()" placeholder="Rotulo" />
                <select class="select mono" style="width: 150px;" [(ngModel)]="attr.type" [disabled]="!isEditable()">
                  @for (t of attributeTypes(); track t) {
                    <option [value]="t">{{ t }}</option>
                  }
                </select>
                <label class="row" style="font-size: 12px;">
                  <input type="checkbox" [(ngModel)]="attr.required" [disabled]="!isEditable()" />
                  Obrigatorio
                </label>
                @if (isEditable()) {
                  <button class="btn btn-danger" type="button" (click)="rev.attributes.splice($index, 1)">x</button>
                }
              </div>
            }

            <div class="row" style="margin-top: 10px;">
              <h4 style="margin: 0;">Decisoes &amp; Severidades ({{ rev.decisions.length }})</h4>
              <span class="spacer"></span>
              @if (isEditable()) {
                <button class="btn" type="button" (click)="addDecision(rev)">+ Decisao</button>
              }
            </div>
            @for (dec of rev.decisions; track $index) {
              <div class="row">
                <input class="input mono" style="width: 140px;" [(ngModel)]="dec.code" [disabled]="!isEditable()" placeholder="DECLINE" />
                <input class="input" style="flex: 1;" [(ngModel)]="dec.label" [disabled]="!isEditable()" placeholder="Rotulo" />
                <input class="input mono" type="number" style="width: 100px;" [(ngModel)]="dec.severity" [disabled]="!isEditable()" title="Severidade" />
                <input class="input mono" style="width: 110px;" [(ngModel)]="dec.color" [disabled]="!isEditable()" placeholder="#ef4444" />
                @if (isEditable()) {
                  <button class="btn btn-danger" type="button" (click)="rev.decisions.splice($index, 1)">x</button>
                }
              </div>
            }
          }

          <!-- TAB 6: MODEL REVISION COMPARE (DIFF) -->
          @if (activeTab() === 'DIFF') {
            <div class="row">
              <h4 style="margin: 0;">Comparar Revisoes (Model Revision Compare)</h4>
              <span class="spacer"></span>
              <select class="select" style="width: 320px;" [(ngModel)]="compareBaseRevisionId">
                <option value="">Selecione a revisao base...</option>
                @for (other of comparableRevisions(); track other.id) {
                  <option [value]="other.id">
                    {{ other.key }} v{{ other.version }} [{{ other.status }}] — {{ other.name }}
                  </option>
                }
              </select>
              <button
                class="btn btn-primary"
                type="button"
                [disabled]="!compareBaseRevisionId || facade.loadingDiff()"
                (click)="runCompare()"
              >
                {{ facade.loadingDiff() ? 'Comparando...' : 'Gerar Difference Report' }}
              </button>
            </div>

            @if (facade.diffReport(); as diff) {
              <ygg-revision-diff-viewer [report]="diff" />
            } @else {
              <p class="muted">
                Selecione uma revisao base (por padrao o Champion ativo) e clique em <strong>Gerar Difference Report</strong> para comparar regras, counters, precedents e impactos.
              </p>
            }
          }

          <!-- TAB 7: GOVERNANCE AUDIT, 4-EYES APPROVAL QUEUE & LIVE SHADOW CHALLENGER -->
          @if (activeTab() === 'GOVERNANCE') {
            <div class="rule-card" style="margin-bottom: 16px;">
              <div class="row" style="margin-bottom: 8px;">
                <div>
                  <strong>Live Shadow Challenger (Trafego Real em Paralelo)</strong>
                  <div class="muted" style="font-size: 12px;">
                    Executa uma revisao Challenger assincronamente em Virtual Threads sobre o trafego ao vivo sem impactar a decisao do Champion.
                  </div>
                </div>
                <span class="spacer"></span>
                @if (activeShadowForModel(rev.key); as shadow) {
                  <span class="badge badge-challenger mono">
                    ATIVO: {{ shadow.challengerRevisionId }} ({{ shadow.samplingPercentage }}%)
                  </span>
                } @else {
                  <span class="badge badge-archived">INATIVO</span>
                }
              </div>

              <div class="row" style="gap: 10px; align-items: flex-end; flex-wrap: wrap;">
                <div>
                  <label class="muted" style="font-size: 11.5px;">Amostragem (%)</label>
                  <input class="input mono" type="number" min="1" max="100" [(ngModel)]="shadowSamplingPercent" style="width: 110px;" />
                </div>
                <button class="btn btn-primary" type="button" (click)="activateShadowForSelected(rev)">
                  Ativar esta Revisao como Shadow
                </button>
                @if (activeShadowForModel(rev.key)) {
                  <button class="btn btn-danger" type="button" (click)="disableShadow(rev.key)">
                    Desativar Shadow
                  </button>
                }
              </div>
            </div>

            <h4 style="margin: 0;">Solicitacoes de Promocao 4-Olhos ({{ facade.promotionRequests().length }})</h4>
            @if (facade.promotionRequests().length === 0) {
              <p class="muted">Nenhuma solicitacao de aprovacao 4-olhos registrada ainda.</p>
            } @else {
              <table class="table" style="margin-bottom: 14px;">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Revisao</th>
                    <th>Solicitado por</th>
                    <th>Revisado por</th>
                    <th>Data</th>
                  </tr>
                </thead>
                <tbody>
                  @for (req of facade.promotionRequests(); track req.id) {
                    <tr>
                      <td>
                        <span
                          class="badge"
                          [class.badge-info]="req.status === 'PENDING'"
                          [class.badge-champion]="req.status === 'APPROVED'"
                          [class.badge-danger]="req.status === 'REJECTED'"
                        >
                          {{ req.status }}
                        </span>
                      </td>
                      <td class="mono">{{ req.revisionId }}</td>
                      <td class="mono">{{ req.requestedBy }}</td>
                      <td class="mono muted">{{ req.reviewedBy ?? 'Aguardando revisor' }}</td>
                      <td class="mono muted">{{ req.requestedAt | date:'short' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }

            <h4 style="margin: 0;">Linha do Tempo de Governanca (Promocoes &amp; Rollbacks)</h4>
            @if (facade.governanceAudit().length === 0) {
              <p class="muted">Nenhum evento de governanca registrado para este mandator ainda.</p>
            } @else {
              <table class="table">
                <thead>
                  <tr>
                    <th>Acao</th>
                    <th>Revisao</th>
                    <th>Champion Anterior</th>
                    <th>Detalhes</th>
                    <th>Data</th>
                  </tr>
                </thead>
                <tbody>
                  @for (entry of facade.governanceAudit(); track entry.id) {
                    <tr>
                      <td>
                        <span class="badge" [class.badge-champion]="entry.action === 'PROMOTE'" [class.badge-challenger]="entry.action === 'ROLLBACK'" [class.badge-info]="entry.action !== 'PROMOTE' && entry.action !== 'ROLLBACK'">
                          {{ entry.action }}
                        </span>
                      </td>
                      <td class="mono">{{ entry.revisionId }}</td>
                      <td class="mono muted">{{ entry.previousChampionId ?? '-' }}</td>
                      <td>{{ entry.details ?? '-' }}</td>
                      <td class="mono muted">{{ entry.createdAt | date:'short' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          }
        </div>
      } @else {
        <div class="card"><p class="muted">Selecione ou crie uma revisao para editar.</p></div>
      }
    </div>
    }
  `,
  styles: [
    `
      .seg-mini {
        display: inline-flex;
        gap: 3px;
        padding: 3px;
        border-radius: 10px;
        background: var(--bg-surface-low);
        border: 1px solid var(--border-subtle);
      }
      .seg-mini-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border-radius: 7px;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .seg-mini-active {
        background: var(--bg-surface);
        color: var(--accent);
        box-shadow: var(--shadow-sm);
      }
      .catalog-card {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 14px;
      }
      .catalog-icon {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        background: var(--bg-surface-low);
        color: var(--accent);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .catalog-icon-prod {
        background: var(--success-bg);
        color: var(--on-success-bg);
      }
      .tree-stats-bar {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        text-align: center;
        padding: 10px 12px;
        border-radius: 8px;
        background: var(--bg-surface-low);
        border: 1px solid var(--border-subtle);
      }
      .catalog-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-top: 12px;
        border-top: 1px solid var(--border-subtle);
      }
      .rev-item {
        padding: 10px;
        border: 1px solid var(--border-subtle);
        border-radius: 8px;
        margin-bottom: 8px;
        cursor: pointer;
        background: var(--bg-surface);
      }
      .rev-active {
        border-color: var(--accent);
        background: var(--bg-surface-low);
      }
      .tabs-bar {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        border-bottom: 1px solid var(--border-subtle);
        padding-bottom: 10px;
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
      .rule-card {
        border: 1px solid var(--border-subtle);
        border-radius: 10px;
        padding: 12px;
        background: var(--bg-surface-low);
      }
      .golive-panel {
        padding: 14px;
        border-radius: 10px;
        border: 1px solid var(--warning);
        background: var(--warning-bg);
        color: var(--on-warning-bg);
      }
      .warn-box {
        padding: 10px 12px;
        border-radius: 8px;
        background: var(--warning-bg);
        border: 1px solid var(--warning);
        color: var(--on-warning-bg);
        font-size: 12.5px;
      }
    `,
  ],
})
export class RevisionsPage {
  readonly mandatorFacade = inject(MandatorFacade);
  readonly metadataFacade = inject(MetadataFacade);
  readonly facade = inject(AuthoringFacade);
  readonly scaleFacade = inject(ScaleFacade);

  readonly layoutMode = signal<'CATALOG' | 'STUDIO'>('CATALOG');
  readonly statusFilter = signal<'ALL' | 'CHAMPION' | 'CHALLENGER'>('ALL');
  readonly catalogSearch = signal('');
  readonly activeTab = signal<AuthoringTab>('RULES');

  readonly filteredCatalogRevisions = computed(() => {
    const q = this.catalogSearch().trim().toLowerCase();
    const filter = this.statusFilter();
    return this.facade.revisions().filter((rev) => {
      if (filter === 'CHAMPION' && rev.status !== 'CHAMPION') return false;
      if (filter === 'CHALLENGER' && rev.status !== 'CHALLENGER' && rev.status !== 'PENDING_APPROVAL') return false;
      if (q) {
        const hay = `${rev.key} ${rev.name} ${rev.id} ${rev.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  countByStatus(status: string): number {
    return this.facade.revisions().filter((r) => r.status === status).length;
  }

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly onboardingFacade = inject(OnboardingFacade);

  readonly focusedModelWorkspace = signal(false);
  private requestedRevisionId: string | null = null;

  openInStudio(rev: ModelRevision): void {
    this.facade.selectRevision(rev);
    void this.router.navigate(['/models', rev.id]);
  }

  switchWorkspaceRevision(revisionId: string): void {
    const target = this.facade.revisions().find((r) => r.id === revisionId);
    if (target) {
      this.facade.selectRevision(target);
      void this.router.navigate(['/models', target.id]);
    }
  }

  simulateRevision(rev: ModelRevision): void {
    void this.router.navigate(['/playground'], {
      queryParams: { revisionId: rev.id, mode: 'PLAYGROUND' },
    });
  }

  newModelKey = 'payments.fraud';
  newModelName = 'Fraude em Pagamentos';
  compareBaseRevisionId = '';
  shadowSamplingPercent = 100;
  importError: string | null = null;

  readonly isEditable = computed(() => isRevisionEditable(this.facade.selectedRevision()));
  readonly dualControlEnabled = computed(() => Boolean(this.mandatorFacade.selectedMandator()?.dualControlEnabled));

  readonly comparableRevisions = computed(() => {
    const selected = this.facade.selectedRevision();
    if (!selected) return [];
    return this.facade.revisions().filter((r) => r.id !== selected.id);
  });

  readonly fieldSuggestions = computed(() => {
    const rev = this.facade.selectedRevision();
    if (!rev) return [];
    return [
      ...rev.attributes.map((a) => a.name),
      ...rev.counters.map((c) => c.name),
      ...rev.precedents.map((p) => p.name),
      '_timestamp',
      '_eventId',
      '_mandatorId',
    ];
  });

  readonly finalRuleSuggestions = computed(() => [
    '_score',
    '_matchedRuleCount',
    '_decision',
    '_reasonCodes',
    ...this.fieldSuggestions(),
  ]);

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const revId = params.get('revisionId');
      this.requestedRevisionId = revId;
      if (revId) {
        this.focusedModelWorkspace.set(true);
        this.layoutMode.set('STUDIO');
        const match = this.facade.revisions().find((r) => r.id === revId);
        if (match) {
          this.facade.selectRevision(match);
        }
      } else {
        this.focusedModelWorkspace.set(false);
      }
    });

    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      void this.facade.loadRevisions(mandatorId);
      void this.scaleFacade.loadShadowDeployments(mandatorId);
    });

    effect(() => {
      const revisions = this.facade.revisions();
      if (this.requestedRevisionId && revisions.length > 0) {
        const match = revisions.find((r) => r.id === this.requestedRevisionId);
        if (match && this.facade.selectedRevision()?.id !== match.id) {
          this.facade.selectRevision(match);
        }
      }
    });
  }

  activeShadowForModel(modelKey: string) {
    return this.scaleFacade.shadowDeployments().find((s) => s.modelKey === modelKey && s.enabled) ?? null;
  }

  async activateShadowForSelected(rev: ModelRevision): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    await this.scaleFacade.configureShadow(mandatorId, {
      modelKey: rev.key,
      challengerRevisionId: rev.id,
      samplingPercentage: Math.max(1, Math.min(100, Number(this.shadowSamplingPercent) || 100)),
      enabled: true,
    });
  }

  async disableShadow(modelKey: string): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    await this.scaleFacade.deleteShadow(mandatorId, modelKey);
  }

  counterAggregations(): string[] {
    return this.metadataFacade.metadata()?.counterAggregations ?? [
      'COUNT',
      'SUM',
      'AVERAGE',
      'MINIMUM',
      'MAXIMUM',
      'MEDIAN',
      'STANDARD_DEVIATION',
      'PERCENTILE_95',
      'DISTINCT_COUNT',
      'FIRST',
      'LAST',
    ];
  }

  precedentOperations(): string[] {
    return this.metadataFacade.metadata()?.precedentOperations ?? [
      'PREVIOUS_VALUE',
      'SECONDS_SINCE_PREVIOUS',
      'CHANGED_FROM_PREVIOUS',
      'GEO_DISTANCE_KILOMETERS',
      'GEO_SPEED_KILOMETERS_PER_HOUR',
    ];
  }

  attributeTypes(): string[] {
    const map = this.metadataFacade.metadata()?.attributeTypeOperators;
    return map ? Object.keys(map) : ['STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'LIST', 'IP_ADDRESS', 'GEOLOCATION'];
  }

  async createNewChallenger(): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    const decisions = this.metadataFacade.metadata()?.defaultFraudDecisions ?? [];
    const draft = createStarterRevisionDraft(mandatorId, this.newModelKey.trim(), this.newModelName.trim(), decisions);
    await this.facade.createChallenger(mandatorId, draft);
  }

  async openDiffTab(): Promise<void> {
    this.activeTab.set('DIFF');
    const selected = this.facade.selectedRevision();
    if (!selected) return;
    const others = this.comparableRevisions();
    const activeChampion = others.find((r) => r.key === selected.key && r.status === 'CHAMPION');
    const fallback = others.find((r) => r.key === selected.key) ?? others[0];
    this.compareBaseRevisionId = activeChampion?.id ?? fallback?.id ?? '';
    if (this.compareBaseRevisionId) {
      await this.facade.compareWithBase(this.compareBaseRevisionId);
    }
  }

  async runCompare(): Promise<void> {
    if (!this.compareBaseRevisionId) return;
    await this.facade.compareWithBase(this.compareBaseRevisionId);
  }

  exportJson(rev: ModelRevision): void {
    const json = JSON.stringify(rev, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${rev.key}-v${rev.version}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async onImportJson(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) {
      this.importError = 'Selecione um Mandator antes de importar uma revisao JSON.';
      return;
    }

    this.importError = null;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ModelRevision;
      const draft: ModelRevision = {
        ...parsed,
        id: '',
        mandatorId,
        status: 'CHALLENGER',
      };
      await this.facade.createChallenger(mandatorId, draft);
    } catch {
      this.importError = 'Arquivo JSON invalido ou fora do contrato de ModelRevision.';
    }
  }

  readonly ruleSearch = signal('');
  readonly ruleModeFilter = signal<'ALL' | 'ACTIVE' | 'SHADOW' | 'DISABLED'>('ALL');
  private readonly collapsedRuleIds = signal<Set<string>>(new Set());

  filteredRules(rev: ModelRevision) {
    const q = this.ruleSearch().trim().toLowerCase();
    const modeFilter = this.ruleModeFilter();
    return rev.rules.filter((r) => {
      if (modeFilter !== 'ALL' && r.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.decision ?? '').toLowerCase().includes(q)
      );
    });
  }

  isRuleCollapsed(ruleId: string): boolean {
    return this.collapsedRuleIds().has(ruleId);
  }

  toggleRuleCollapsed(ruleId: string): void {
    const next = new Set(this.collapsedRuleIds());
    if (next.has(ruleId)) {
      next.delete(ruleId);
    } else {
      next.add(ruleId);
    }
    this.collapsedRuleIds.set(next);
  }

  allRulesCollapsed(rev: ModelRevision): boolean {
    return rev.rules.length > 0 && rev.rules.every((r) => this.collapsedRuleIds().has(r.id));
  }

  toggleAllRulesCollapsed(rev: ModelRevision): void {
    if (this.allRulesCollapsed(rev)) {
      this.collapsedRuleIds.set(new Set());
    } else {
      this.collapsedRuleIds.set(new Set(rev.rules.map((r) => r.id)));
    }
  }

  sortRulesByPriority(rev: ModelRevision): void {
    rev.rules.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  }

  duplicateRule(rev: ModelRevision, source: ModelRevision['rules'][number]): void {
    const clone = JSON.parse(JSON.stringify(source)) as ModelRevision['rules'][number];
    clone.id = `${source.id}-copy-${rev.rules.length + 1}`;
    clone.name = `${source.name} (Cópia)`;
    const idx = rev.rules.indexOf(source);
    rev.rules.splice(idx >= 0 ? idx + 1 : rev.rules.length, 0, clone);
  }

  removeRule(rev: ModelRevision, target: ModelRevision['rules'][number]): void {
    const idx = rev.rules.indexOf(target);
    if (idx >= 0) {
      rev.rules.splice(idx, 1);
    }
  }

  addRuleFromPreset(rev: ModelRevision, kind: 'HIGH_VALUE' | 'BLACKLIST'): void {
    const n = rev.rules.length + 1;
    if (kind === 'HIGH_VALUE') {
      rev.rules.unshift({
        id: `R-HIGH-VALUE-${n}`,
        name: `Alto Valor #${n}`,
        description: null,
        priority: 90,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: {
          type: 'GROUP',
          operator: 'AND',
          children: [createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 5000)],
        },
        score: 60,
        scoreMode: 'ADD',
        decision: 'REVIEW',
        reasonCodes: ['HIGH_VALUE'],
        output: {},
      });
    } else {
      rev.rules.unshift({
        id: `R-LIST-CHECK-${n}`,
        name: `Verificação em Lista #${n}`,
        description: null,
        priority: 120,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: {
          type: 'GROUP',
          operator: 'AND',
          children: [createDefaultConditionLeaf('payee.pixKey', 'IN_LIST', 'blocked_pix_keys')],
        },
        score: 100,
        scoreMode: 'ADD',
        decision: 'DECLINE',
        reasonCodes: ['LIST_MATCH'],
        output: {},
      });
    }
  }

  duplicateCounter(rev: ModelRevision, source: CounterDefinition): void {
    const clone = JSON.parse(JSON.stringify(source)) as CounterDefinition;
    clone.name = `${source.name}_copy_${rev.counters.length + 1}`;
    rev.counters.push(clone);
  }

  addRule(rev: ModelRevision): void {
    rev.rules.unshift({
      id: `R-REGRA-${rev.rules.length + 1}`,
      name: `Nova Regra ${rev.rules.length + 1}`,
      description: null,
      priority: 50,
      mode: 'ACTIVE',
      validFrom: null,
      validUntil: null,
      condition: createDefaultConditionGroup('AND'),
      score: 25,
      scoreMode: 'ADD',
      decision: null,
      reasonCodes: [],
      output: {},
    });
  }

  addFinalRule(rev: ModelRevision): void {
    rev.finalRules.push({
      id: `final-${rev.finalRules.length + 1}`,
      name: `Final Rule ${rev.finalRules.length + 1}`,
      description: null,
      priority: 100 - rev.finalRules.length * 10,
      enabled: true,
      validFrom: null,
      validUntil: null,
      condition: createDefaultConditionLeaf('_score', 'GREATER_THAN_OR_EQUALS', 80),
      decision: 'DECLINE',
      reasonCodes: [],
      output: {},
    });
  }

  addCounter(rev: ModelRevision): void {
    rev.counters.push({
      name: `counter.metric_${rev.counters.length + 1}`,
      description: null,
      indexFields: ['card.id'],
      valueField: 'amount',
      aggregation: 'COUNT',
      windowSeconds: 600,
      includeCurrentEvent: true,
      filter: null,
    });
  }

  toggleCounterFilter(counter: CounterDefinition): void {
    counter.filter = counter.filter ? null : createDefaultConditionGroup('AND');
  }

  addPrecedent(rev: ModelRevision): void {
    rev.precedents.push({
      name: `precedent.metric_${rev.precedents.length + 1}`,
      description: null,
      indexFields: ['card.id'],
      targetField: 'device.location',
      operation: 'GEO_SPEED_KILOMETERS_PER_HOUR',
      maxLookbackSeconds: 86400,
      filter: null,
    });
  }

  togglePrecedentFilter(prec: PrecedentDefinition): void {
    prec.filter = prec.filter ? null : createDefaultConditionGroup('AND');
  }

  addAttribute(rev: ModelRevision): void {
    rev.attributes.push({
      name: `field_${rev.attributes.length + 1}`,
      label: `Campo ${rev.attributes.length + 1}`,
      type: 'STRING',
      description: null,
      required: false,
      allowedValues: [],
    });
  }

  addDecision(rev: ModelRevision): void {
    rev.decisions.push({
      code: `DECISION_${rev.decisions.length + 1}`,
      label: 'Nova Decisao',
      severity: (rev.decisions.length + 1) * 10,
      color: '#38bdf8',
    });
  }

  joinCsv(items: string[] | null | undefined): string {
    return (items ?? []).join(', ');
  }

  splitCsv(raw: string): string[] {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
}
