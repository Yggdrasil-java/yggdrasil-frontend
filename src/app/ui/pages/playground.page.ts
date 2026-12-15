import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MandatorFacade } from '../../application/mandator.facade';
import { AuthoringFacade } from '../../application/authoring.facade';
import { PlaygroundFacade } from '../../application/playground.facade';
import { MetadataFacade } from '../../application/metadata.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { DecisionApiRepository } from '../../infrastructure/decision-api.repository';
import { ModelRevisionApiRepository } from '../../infrastructure/model-revision-api.repository';
import { EvaluationResult } from '../../domain/evaluation.models';
import {
  FRAUD_SUITE_INLINE_MODEL,
  FRAUD_TEST_CASES,
  FraudTestCase,
} from '../../domain/fraud-test-scenarios.data';
import { ModelRevision, RuleDefinition } from '../../domain/revision.models';
import { BpmnExecutionFlowComponent } from '../components/bpmn-execution-flow.component';
import { LivingDecisionTreeComponent } from '../components/living-decision-tree.component';
import { RuleQuickEditEvent } from '../components/rule-node-inspector-drawer.component';
import { ConditionTraceTreeComponent } from '../components/condition-trace-tree.component';
import { InfoTipComponent } from '../components/info-tip.component';
import { TranslatePipe } from '../components/translate.pipe';

type SimulatorMode = 'INLINE' | 'PLAYGROUND' | 'LIVE';
type CanvasTab = 'RULE_EDITOR' | 'TREE' | 'BPMN';

interface QuickRuleForm {
  id: string;
  name: string;
  field: string;
  operator: string;
  rawValue: string;
  decision: string;
  score: number;
  reasonCode: string;
}

const DEFAULT_DECISIONS = [
  { code: 'APPROVE', label: 'Aprovar', severity: 10, color: '#10b981' },
  { code: 'CHALLENGE', label: 'Desafio 2FA', severity: 50, color: '#38bdf8' },
  { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#f59e0b' },
  { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#ef4444' },
];

const FALLBACK_OPERATORS = [
  'EQUALS',
  'NOT_EQUALS',
  'GREATER_THAN',
  'GREATER_THAN_OR_EQUALS',
  'LESS_THAN',
  'LESS_THAN_OR_EQUALS',
  'BETWEEN',
  'CONTAINS',
  'CONTAINS_IGNORE_CASE',
  'STARTS_WITH',
  'ENDS_WITH',
  'MATCHES_REGEX',
  'IN',
  'NOT_IN',
  'IN_LIST',
  'IS_NULL',
  'IS_NOT_NULL',
];

@Component({
  selector: 'ygg-playground-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    LivingDecisionTreeComponent,
    BpmnExecutionFlowComponent,
    ConditionTraceTreeComponent,
    InfoTipComponent,
    TranslatePipe,
  ],
  template: `
    <!-- Top Workbench Bar: Mode Switcher & Context -->
    <div class="workbench-header card" style="margin-bottom: 16px; padding: 14px 18px;">
      <div class="row" style="justify-content: space-between; gap: 12px; flex-wrap: wrap;">
        <div class="row" style="gap: 10px;">
          <h2 style="margin: 0; font-size: 18px;">
            @if (mode() === 'INLINE') {
              Sandbox Rápido · Regra &amp; JSON
            } @else {
              {{ activeRevision() ? activeRevision()!.name : ('playground.defaultTitle' | t) }}
            }
          </h2>
          @if (mode() === 'INLINE') {
            <span class="badge badge-info mono">SEM BANCO · DRY-RUN</span>
            <ygg-info-tip term="inlineSandbox" />
          } @else if (activeRevision()) {
            <span
              class="badge mono"
              [class.badge-champion]="activeRevision()!.status === 'CHAMPION'"
              [class.badge-challenger]="activeRevision()!.status !== 'CHAMPION'"
            >
              v{{ activeRevision()!.version }} · {{ activeRevision()!.status }}
            </span>
          }
        </div>

        <!-- 3-Way Mode Segmented Switcher & Ergonomic Toggles -->
        <div class="row" style="gap: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="ergo-pill"
            [class.ergo-pill-active]="autoSimulate()"
            (click)="toggleAutoSimulate()"
            title="Re-simula automaticamente após 450ms ao editar o JSON ou regras (desabilitado no modo Live com gravação)"
          >
            <span class="material-symbols-outlined" style="font-size: 15px;">autorenew</span>
            <span>Auto-Simular: {{ autoSimulate() ? 'ON' : 'OFF' }}</span>
          </button>

          <button
            type="button"
            class="ergo-pill"
            [class.ergo-pill-active]="sidebarCollapsed()"
            (click)="sidebarCollapsed.set(!sidebarCollapsed())"
            title="Expandir a árvore em 100% da largura ocultando o painel JSON lateral"
          >
            <span class="material-symbols-outlined" style="font-size: 15px;">
              {{ sidebarCollapsed() ? 'right_panel_open' : 'right_panel_close' }}
            </span>
            <span>{{ sidebarCollapsed() ? 'Mostrar Painel JSON' : 'Focar Árvore' }}</span>
          </button>

          <div class="mode-switcher" role="tablist" aria-label="Modo do simulador">
            <button
              type="button"
              class="mode-btn"
              [class.mode-btn-active]="mode() === 'INLINE'"
              (click)="setMode('INLINE')"
            >
              <span class="material-symbols-outlined" style="font-size: 15px;">code</span>
              Regra + JSON (Sandbox)
            </button>
            <button
              type="button"
              class="mode-btn"
              [class.mode-btn-active]="mode() === 'PLAYGROUND'"
              (click)="setMode('PLAYGROUND')"
            >
              <span class="material-symbols-outlined" style="font-size: 15px;">science</span>
              Revisão Salva
            </button>
            <button
              type="button"
              class="mode-btn"
              [class.mode-btn-active]="mode() === 'LIVE'"
              (click)="setMode('LIVE')"
            >
              <span class="material-symbols-outlined" style="font-size: 15px;">bolt</span>
              Live Champion
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Feedback Toast (Saved Challenger / Cloned Champion) -->
    @if (feedbackMessage(); as fb) {
      <div class="feedback-strip" style="margin-bottom: 14px;">
        <div class="row" style="gap: 8px;">
          <span class="material-symbols-outlined" style="font-size: 18px;">check_circle</span>
          <span>{{ fb }}</span>
        </div>
        <button type="button" class="btn btn-xs" (click)="feedbackMessage.set(null)">Fechar</button>
      </div>
    }

    <!-- What-If Before -> After Diff Banner -->
    @if (whatIfDraftRevision(); as draftRev) {
      <div class="whatif-diff-banner" style="margin-bottom: 14px;">
        <div class="row" style="gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-challenger mono">WHAT-IF ATIVO · {{ whatIfEditedRuleId() }}</span>
          @if (whatIfBaselineResult(); as base) {
            @if (playgroundFacade.result(); as cur) {
              <div class="whatif-compare mono">
                <span class="whatif-before">
                  Antes: {{ base.decision ?? '—' }} ({{ base.score | number:'1.0-2' }})
                </span>
                <span class="material-symbols-outlined" style="font-size: 16px;">arrow_forward</span>
                <span
                  class="whatif-after"
                  [class.whatif-changed]="base.decision !== cur.decision || base.score !== cur.score"
                >
                  Depois: {{ cur.decision ?? '—' }} ({{ cur.score | number:'1.0-2' }})
                </span>
                @if (base.decision !== cur.decision) {
                  <span class="badge badge-danger">VEREDITO MUDOU</span>
                } @else if (base.score !== cur.score) {
                  <span class="badge badge-challenger">SCORE MUDOU</span>
                } @else {
                  <span class="badge badge-archived">MESMO RESULTADO</span>
                }
              </div>
            }
          }
        </div>

        <div class="row" style="gap: 6px; flex-wrap: wrap;">
          @if (activeRevision()?.status === 'CHALLENGER') {
            <button
              type="button"
              class="btn btn-primary btn-xs"
              [disabled]="savingRuleEdit()"
              (click)="persistActiveWhatIfToChallenger()"
            >
              <span class="material-symbols-outlined" style="font-size: 15px;">save</span>
              Salvar no Challenger
            </button>
          } @else if (activeRevision()?.status === 'CHAMPION') {
            <button
              type="button"
              class="btn btn-primary btn-xs"
              [disabled]="savingRuleEdit()"
              (click)="cloneActiveWhatIfAsChallenger()"
            >
              <span class="material-symbols-outlined" style="font-size: 15px;">content_copy</span>
              Clonar Champion como Challenger
            </button>
          }
          <button type="button" class="btn btn-xs" (click)="discardWhatIf()">Descartar What-If</button>
        </div>
      </div>
    }

    <!-- Split Workbench: Left (Rule / Tree / BPMN) | Right (Event JSON + Outcome + Trace) -->
    <div
      class="workbench-grid"
      [class.workbench-grid-expanded]="sidebarCollapsed()"
      (keydown.control.enter)="run()"
      (keydown.meta.enter)="run()"
    >
      <!-- LEFT COLUMN -->
      <section class="workbench-canvas-col">
        <div class="row" style="justify-content: space-between; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <div class="view-switcher">
            @if (mode() === 'INLINE') {
              <button
                type="button"
                class="view-tab"
                [class.view-tab-active]="viewMode() === 'RULE_EDITOR'"
                (click)="viewMode.set('RULE_EDITOR')"
              >
                <span class="material-symbols-outlined" style="font-size: 16px;">tune</span>
                Regra (Visual &amp; JSON)
              </button>
            }
            <button
              type="button"
              class="view-tab"
              [class.view-tab-active]="viewMode() === 'TREE'"
              (click)="viewMode.set('TREE')"
            >
              <span class="material-symbols-outlined" style="font-size: 16px;">park</span>
              {{ 'playground.tabTree' | t }}
            </button>
            <button
              type="button"
              class="view-tab"
              [class.view-tab-active]="viewMode() === 'BPMN'"
              (click)="viewMode.set('BPMN')"
            >
              <span class="material-symbols-outlined" style="font-size: 16px;">account_tree</span>
              {{ 'playground.tabBpmn' | t }}
            </button>
            <ygg-info-tip term="bpmn" style="margin-left: 4px; align-self: center;" />
          </div>

          @if (playgroundFacade.result(); as r) {
            <span class="mono muted" style="font-size: 12px;">
              {{ r.revisionKey }} v{{ r.revisionVersion }} · {{ formatLatency(r.totalDurationMicros) }}
            </span>
          }
        </div>

        <!-- TAB 1 (INLINE): Side-by-Side Rule Editor (Quick Form + Raw Rule JSON) -->
        @if (mode() === 'INLINE' && viewMode() === 'RULE_EDITOR') {
          <div class="card" style="display: flex; flex-direction: column; gap: 14px;">
            <div class="row" style="justify-content: space-between; gap: 8px; flex-wrap: wrap;">
              <div>
                <strong style="font-family: var(--font-display); font-size: 15px;">Definição da Regra (Esquerda)</strong>
                <div class="muted" style="font-size: 12px;">
                  Edite o formulário rápido ou cole o JSON da regra diretamente. Roda no motor Java 25 real com trace completo.
                </div>
              </div>
              <div class="row" style="gap: 6px; flex-wrap: wrap;">
                <button type="button" class="preset-pill preset-neutral" (click)="applyRuleTemplate('FRAUD_SUITE')">
                  Suite Antifraude (6 Regras)
                </button>
                <button type="button" class="preset-pill preset-neutral" (click)="applyRuleTemplate('SIMPLE')">
                  PIX Alto Valor
                </button>
                <button type="button" class="preset-pill preset-neutral" (click)="applyRuleTemplate('COMPOUND')">
                  AND (Valor + País)
                </button>
                <button type="button" class="preset-pill preset-neutral" (click)="applyRuleTemplate('MULTI_SCORE')">
                  Multi-Regra + Score
                </button>
              </div>
            </div>

            <!-- Quick 1st-Rule Visual Builder (Synced 2-way with JSON) -->
            <div class="card-recessed quick-builder">
              <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
                <span class="mono muted" style="font-size: 11px; font-weight: 700; letter-spacing: 0.05em;">
                  EDIÇÃO RÁPIDA · 1ª REGRA (SINCRONIZADA COM O JSON)
                </span>
                <span class="badge badge-info mono">{{ quickRule.id }}</span>
              </div>

              <div class="quick-grid">
                <div>
                  <label class="field-label">Campo no JSON</label>
                  <input
                    class="input mono"
                    [(ngModel)]="quickRule.field"
                    (ngModelChange)="syncQuickRuleToJson()"
                    placeholder="ex.: amount ou device.country"
                  />
                </div>
                <div>
                  <label class="field-label">Operador</label>
                  <select
                    class="select mono"
                    [(ngModel)]="quickRule.operator"
                    (ngModelChange)="syncQuickRuleToJson()"
                  >
                    @for (op of availableOperators(); track op) {
                      <option [value]="op">{{ op }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="field-label">Valor Esperado</label>
                  <input
                    class="input mono"
                    [(ngModel)]="quickRule.rawValue"
                    (ngModelChange)="syncQuickRuleToJson()"
                    placeholder="5000 ou BR ou [1,2]"
                  />
                </div>
              </div>

              <div class="quick-grid" style="margin-top: 10px;">
                <div>
                  <label class="field-label">Nome da Regra</label>
                  <input
                    class="input"
                    [(ngModel)]="quickRule.name"
                    (ngModelChange)="syncQuickRuleToJson()"
                    placeholder="Descrição da regra"
                  />
                </div>
                <div>
                  <label class="field-label">Decisão ao Disparar</label>
                  <select
                    class="select mono"
                    [(ngModel)]="quickRule.decision"
                    (ngModelChange)="syncQuickRuleToJson()"
                  >
                    <option value="DECLINE">DECLINE (Bloquear)</option>
                    <option value="REVIEW">REVIEW (Revisão)</option>
                    <option value="CHALLENGE">CHALLENGE (2FA)</option>
                    <option value="APPROVE">APPROVE (Aprovar)</option>
                  </select>
                </div>
                <div>
                  <label class="field-label">Score</label>
                  <input
                    class="input mono"
                    type="number"
                    [(ngModel)]="quickRule.score"
                    (ngModelChange)="syncQuickRuleToJson()"
                  />
                </div>
              </div>
            </div>

            <!-- Rule JSON Code Editor -->
            <div>
              <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
                <label class="field-label" style="margin: 0;">
                  JSON da Regra / Modelo
                  <span class="muted" style="font-weight: 400;">
                    (aceita 1 regra, &#123; rules, defaultDecision &#125; ou ModelRevision completo)
                  </span>
                </label>
                <div class="row" style="gap: 6px;">
                  @if (ruleJsonStatus() === 'VALID') {
                    <span class="badge badge-champion mono" style="font-size: 10.5px;">JSON válido</span>
                  } @else {
                    <span class="badge badge-danger mono" style="font-size: 10.5px;">JSON inválido</span>
                  }
                  <button type="button" class="btn btn-xs" (click)="formatRuleJson()">Formatar</button>
                </div>
              </div>

              <textarea
                class="textarea code-editor"
                rows="17"
                [(ngModel)]="inlineRuleJson"
                (ngModelChange)="onRuleJsonChanged()"
                spellcheck="false"
              ></textarea>
            </div>

            <!-- Live Detailed Condition Tree for Last Run -->
            @if (playgroundFacade.result(); as res) {
              @if (res.ruleTraces.length > 0) {
                <div class="card-recessed">
                  <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
                    <strong style="font-size: 13px;">Avaliação detalhada das condições</strong>
                    <span class="mono muted" style="font-size: 11.5px;">
                      {{ res.matchedRules.length }} de {{ res.ruleTraces.length }} regra(s) disparada(s)
                    </span>
                  </div>
                  <div style="display: flex; flex-direction: column; gap: 10px;">
                    @for (trace of res.ruleTraces; track trace.ruleId) {
                      <div class="inline-trace-card" [class.inline-trace-hit]="trace.matched">
                        <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
                          <div class="row" style="gap: 8px;">
                            <span
                              class="badge mono"
                              [class.badge-champion]="trace.matched"
                              [class.badge-archived]="!trace.matched"
                            >
                              {{ trace.matched ? 'DISPAROU' : 'NÃO DISPAROU' }}
                            </span>
                            <strong style="font-size: 13px;">{{ trace.ruleName }}</strong>
                            <span class="mono muted" style="font-size: 11.5px;">({{ trace.ruleId }})</span>
                          </div>
                          <span class="mono muted" style="font-size: 11.5px;">{{ formatLatency(trace.durationMicros) }}</span>
                        </div>
                        @if (trace.conditionTrace) {
                          <ygg-condition-trace-tree [trace]="trace.conditionTrace" />
                        }
                      </div>
                    }
                  </div>
                </div>
              }
            }
          </div>
        } @else if (viewMode() === 'TREE') {
          <ygg-living-decision-tree
            [revision]="effectiveTreeRevision()"
            [result]="playgroundFacade.result()"
            [inputFacts]="parsedFactsPreview()"
            [simulatorMode]="mode()"
            [operators]="availableOperators()"
            [busy]="savingRuleEdit()"
            (ruleTestWhatIf)="onTreeRuleTestWhatIf($event)"
            (ruleSaveToChallenger)="onTreeRuleSaveToChallenger($event)"
            (ruleCloneAsChallenger)="onTreeRuleCloneAsChallenger($event)"
          />
        } @else {
          @if (playgroundFacade.result(); as bpmnResult) {
            <div class="card">
              <ygg-bpmn-execution-flow [result]="bpmnResult" />
            </div>
          } @else {
            <div class="card muted" style="text-align: center; padding: 48px 16px;">
              Clique em <strong>Simular Fluxo</strong> à direita para gerar o diagrama BPMN 2.0 com Replay animado.
            </div>
          }
        }

        <!-- Fraud Test Suite Batch Results Matrix -->
        @if (suiteResults().length > 0) {
          <div class="card" style="margin-top: 16px;">
            <div class="row" style="justify-content: space-between; margin-bottom: 12px; gap: 8px; flex-wrap: wrap;">
              <div class="row" style="gap: 8px;">
                <strong style="font-family: var(--font-display); font-size: 15px;">Bateria de Testes Antifraude</strong>
                <span
                  class="badge mono"
                  [class.badge-champion]="suitePassedCount() === suiteResults().length"
                  [class.badge-challenger]="suitePassedCount() !== suiteResults().length"
                >
                  {{ suitePassedCount() }}/{{ suiteResults().length }} esperados
                </span>
              </div>
              <button type="button" class="btn btn-xs" (click)="suiteResults.set([])">Fechar Bateria</button>
            </div>

            <div style="overflow-x: auto;">
              <table class="table">
                <thead>
                  <tr>
                    <th>Cenário de Fraude</th>
                    <th>Esperado</th>
                    <th>Decisão Obtida</th>
                    <th>Score</th>
                    <th>Latência</th>
                    <th style="text-align: right;">Inspecionar</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of suiteResults(); track row.testCase.id) {
                    <tr>
                      <td>
                        <div style="font-weight: 600; font-size: 12.5px;">{{ row.testCase.title }}</div>
                        <div class="muted" style="font-size: 11.5px;">{{ row.testCase.description }}</div>
                      </td>
                      <td class="mono" style="font-size: 11.5px;">{{ row.testCase.expectedDecisions.join(' / ') }}</td>
                      <td>
                        <span
                          class="badge mono"
                          [class.badge-champion]="row.passed"
                          [class.badge-danger]="!row.passed"
                        >
                          {{ row.passed ? '✓' : '✗' }} {{ row.result.decision ?? 'NONE' }}
                        </span>
                      </td>
                      <td class="mono">{{ row.result.score | number:'1.0-0' }}</td>
                      <td class="mono muted">{{ formatLatency(row.result.totalDurationMicros) }}</td>
                      <td style="text-align: right;">
                        <button type="button" class="btn btn-xs" (click)="inspectSuiteRow(row)">
                          Ver BPMN
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </section>

      <!-- RIGHT COLUMN: Outcome Banner, Event JSON Simulator & Trace Timeline -->
      @if (!sidebarCollapsed()) {
        <aside class="card workbench-sidebar">
        <!-- Outcome Banner -->
        <div>
          <div class="row" style="justify-content: space-between; margin-bottom: 8px;">
            <span class="muted" style="font-size: 11.5px; font-weight: 700; letter-spacing: 0.04em;">
              {{ 'playground.outcomeTitle' | t }}
            </span>
            @if (playgroundFacade.result(); as res) {
              <span class="mono muted" style="font-size: 12px;">
                {{ res.ruleTraces.length + 2 }} etapas · {{ formatLatency(res.totalDurationMicros) }}
              </span>
            }
          </div>

          @if (playgroundFacade.result(); as res) {
            <div class="outcome-banner" [ngClass]="outcomeBannerClass(res.decision)">
              <div class="row" style="gap: 8px; margin-bottom: 4px;">
                <span class="material-symbols-outlined" aria-hidden="true">{{ outcomeIcon(res.decision) }}</span>
                <strong style="font-family: var(--font-display); font-size: 16px;">
                  {{ res.decision ?? 'SEM DECISÃO' }}
                </strong>
                <span class="spacer"></span>
                <span class="mono" style="font-weight: 700;">Score {{ res.score | number:'1.0-2' }}</span>
              </div>
              <div style="font-size: 12.5px;">
                @if (res.reasonCodes.length > 0) {
                  Motivos: <span class="mono">{{ res.reasonCodes.join(', ') }}</span>
                } @else {
                  Avaliação concluída pela decisão padrão do modelo.
                }
              </div>
            </div>
          } @else {
            <div class="card-recessed muted" style="font-size: 12.5px;">
              Edite o JSON abaixo ou escolha um cenário pronto e clique em <strong>Simular Fluxo</strong>
              <span class="mono" style="opacity: 0.75;">(Ctrl+Enter)</span>.
            </div>
          }
        </div>

        <!-- Simulator Controls -->
        <div class="card-recessed" style="display: flex; flex-direction: column; gap: 12px;">
          <div class="row" style="justify-content: space-between;">
            <strong style="font-family: var(--font-display); font-size: 15px;">
              {{ mode() === 'INLINE' ? 'Payload de Entrada (Direita)' : ('playground.simulatorTitle' | t) }}
            </strong>
            <span class="badge badge-champion">{{ 'playground.liveBadge' | t }}</span>
          </div>

          <!-- 1-Click Fraud Scenario Presets (6 real-world typologies) -->
          <div class="row" style="gap: 6px; flex-wrap: wrap;">
            @for (sc of fraudTestCases; track sc.id) {
              <button
                type="button"
                class="preset-pill"
                [ngClass]="sc.pillClass"
                [title]="sc.description"
                (click)="loadFraudTestCase(sc)"
              >
                {{ sc.shortLabel }}
              </button>
            }
          </div>

          <!-- Context Controls for Saved Revision / Live Champion Modes -->
          @if (mode() !== 'INLINE') {
            @if (!mandatorFacade.selectedMandatorId()) {
              <div class="empty-hint-box">
                <div style="font-weight: 600; font-size: 12.5px; margin-bottom: 4px;">
                  Nenhum Mandator selecionado
                </div>
                <div class="muted" style="font-size: 12px; margin-bottom: 10px;">
                  Selecione um Mandator no topo, provisione o cenário PIX ou teste sem cadastro no Sandbox Rápido.
                </div>
                <div class="row" style="gap: 6px; flex-wrap: wrap;">
                  <button
                    type="button"
                    class="btn btn-primary btn-xs"
                    [disabled]="onboardingFacade.loading()"
                    (click)="provisionPixDemo()"
                  >
                    {{ onboardingFacade.loading() ? 'Provisionando...' : 'Provisionar Cenário PIX' }}
                  </button>
                  <button type="button" class="btn btn-xs" (click)="setMode('INLINE')">
                    Usar Sandbox (Regra + JSON)
                  </button>
                </div>
              </div>
            } @else if (authoringFacade.revisions().length === 0) {
              <div class="empty-hint-box">
                <div style="font-weight: 600; font-size: 12.5px; margin-bottom: 4px;">
                  Nenhuma revisão salva em "{{ mandatorFacade.selectedMandatorId() }}"
                </div>
                <div class="muted" style="font-size: 12px; margin-bottom: 10px;">
                  Provisione o cenário PIX pronto (Champion v1 + Challenger v2), crie uma árvore no Catálogo ou teste direto no modo Regra + JSON.
                </div>
                <div class="row" style="gap: 6px; flex-wrap: wrap;">
                  <button
                    type="button"
                    class="btn btn-primary btn-xs"
                    [disabled]="onboardingFacade.loading()"
                    (click)="provisionPixDemo()"
                  >
                    {{ onboardingFacade.loading() ? 'Provisionando...' : 'Provisionar Cenário PIX' }}
                  </button>
                  <button type="button" class="btn btn-xs" (click)="setMode('INLINE')">
                    Usar Sandbox (Regra + JSON)
                  </button>
                  <a routerLink="/revisions" class="btn btn-xs">Abrir Catálogo</a>
                </div>
              </div>
            } @else if (mode() === 'PLAYGROUND') {
              <div>
                <label class="field-label">Árvore / Revisão</label>
                <select
                  class="select"
                  [ngModel]="selectedRevisionId()"
                  (ngModelChange)="onRevisionChange($event)"
                >
                  @for (rev of authoringFacade.revisions(); track rev.id) {
                    <option [value]="rev.id">{{ rev.key }} v{{ rev.version }} [{{ rev.status }}]</option>
                  }
                </select>
              </div>
            } @else {
              <div style="display: flex; flex-direction: column; gap: 8px;">
                <div>
                  <label class="field-label">Model Key (Champion Ativo)</label>
                  <input
                    class="input mono"
                    [(ngModel)]="liveModelKey"
                    (ngModelChange)="clearAllErrors()"
                    placeholder="pix.fraud"
                  />
                </div>
                <label class="row" style="font-size: 12px; cursor: pointer;">
                  <input type="checkbox" [(ngModel)]="recordEvent" />
                  <span>Gravar histórico &amp; atualizar Counters</span>
                </label>
              </div>
            }
          }

          <!-- Event Payload JSON Editor -->
          <div>
            <div class="row" style="justify-content: space-between; margin-bottom: 4px;">
              <label class="field-label" style="margin: 0;">Payload de Entrada (JSON)</label>
              <button type="button" class="btn btn-xs" (click)="formatFactsJson()">Formatar</button>
            </div>
            <textarea
              class="textarea code-editor"
              rows="11"
              [(ngModel)]="factsJson"
              (ngModelChange)="onFactsJsonChanged()"
              spellcheck="false"
            ></textarea>
          </div>

          <!-- Single Unified Error Alert (never stacked!) -->
          @if (activeError(); as err) {
            <div class="alert-error" style="font-size: 12px;">
              <div style="font-weight: 600;">{{ err }}</div>
              @if (playgroundFacade.validationIssues().length > 0) {
                <ul style="margin: 6px 0 0 16px; padding: 0;">
                  @for (issue of playgroundFacade.validationIssues(); track issue.path + issue.message) {
                    <li class="mono" style="font-size: 11.5px;">
                      <strong>{{ issue.path }}</strong>: {{ issue.message }}
                    </li>
                  }
                </ul>
              }
            </div>
          }

          <div class="row" style="gap: 8px; flex-wrap: wrap;">
            <button
              class="btn btn-primary"
              style="flex: 1;"
              type="button"
              [disabled]="playgroundFacade.running() || runningSuite()"
              (click)="run()"
            >
              <span class="material-symbols-outlined" style="font-size: 16px;">play_arrow</span>
              {{ (playgroundFacade.running() ? 'playground.simulating' : 'playground.simulateBtn') | t }}
            </button>
            <button
              class="btn"
              type="button"
              [disabled]="playgroundFacade.running() || runningSuite()"
              (click)="runFraudSuite()"
              title="Executa os 6 cenários de fraude em lote e gera a matriz de resultados"
            >
              <span class="material-symbols-outlined" style="font-size: 16px;">checklist</span>
              {{ runningSuite() ? 'Rodando...' : 'Bateria (6 Casos)' }}
            </button>
            <button class="btn" type="button" (click)="clearAll()">{{ 'playground.clear' | t }}</button>
          </div>
        </div>

        <!-- Step-by-Step Timeline -->
        @if (playgroundFacade.result(); as res) {
          <div>
            <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
              <strong style="font-family: var(--font-display); font-size: 14.5px;">{{ 'playground.traceTitle' | t }}</strong>
              <span class="mono muted" style="font-size: 11.5px;">{{ res.matchedRules.length }} disparo(s)</span>
            </div>
            <ol class="trace-timeline">
              <li class="trace-row">
                <div class="row" style="gap: 8px;">
                  <span class="material-symbols-outlined" style="color: var(--success);">check_circle</span>
                  <div>
                    <div style="font-size: 12.5px; font-weight: 600;">1. Entrada · Transação Recebida</div>
                    <div class="mono muted" style="font-size: 11.5px;">{{ res.eventId ?? 'sandbox' }}</div>
                  </div>
                </div>
              </li>
              @for (trace of res.ruleTraces; track trace.ruleId; let i = $index) {
                <li class="trace-row">
                  <div class="row" style="gap: 8px;">
                    <span
                      class="material-symbols-outlined"
                      [style.color]="trace.matched ? 'var(--success)' : 'var(--text-secondary)'"
                    >
                      {{ trace.matched ? 'check_circle' : 'radio_button_unchecked' }}
                    </span>
                    <div>
                      <div style="font-size: 12.5px; font-weight: 600;">{{ i + 2 }}. Regra · {{ trace.ruleName }}</div>
                      <div class="mono muted" style="font-size: 11.5px;">
                        {{ trace.matched ? 'DISPAROU (' + trace.mode + ')' : (trace.skipped ? 'Ignorado' : 'Não disparou') }}
                      </div>
                    </div>
                  </div>
                  <span class="mono muted" style="font-size: 11.5px;">{{ formatLatency(trace.durationMicros) }}</span>
                </li>
              }
              <li class="trace-row">
                <div class="row" style="gap: 8px;">
                  <span class="material-symbols-outlined" style="color: var(--accent);">verified</span>
                  <div>
                    <div style="font-size: 12.5px; font-weight: 600;">Decisão · {{ res.decision ?? 'SEM DECISÃO' }}</div>
                    <div class="mono muted" style="font-size: 11.5px;">Score final: {{ res.score | number:'1.0-2' }}</div>
                  </div>
                </div>
                <span class="mono" style="font-size: 11.5px; color: var(--success);">{{ formatLatency(res.totalDurationMicros) }}</span>
              </li>
            </ol>
          </div>
        }
        </aside>
      }
    </div>
  `,
  styles: [`
    .mode-switcher {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      flex-wrap: wrap;
    }
    .mode-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .mode-btn:hover {
      color: var(--text-primary);
    }
    .mode-btn-active {
      background: var(--accent);
      color: var(--on-accent);
    }
    .mode-btn-active:hover {
      color: var(--on-accent);
    }
    .ergo-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      color: var(--text-secondary);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .ergo-pill:hover {
      border-color: var(--accent);
      color: var(--text-primary);
    }
    .ergo-pill-active {
      border-color: var(--success);
      color: var(--success);
      background: var(--success-bg);
    }
    .feedback-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 14px;
      border-radius: var(--radius);
      background: var(--success-bg);
      color: var(--on-success-bg);
      border: 1px solid var(--success);
      font-size: 12.5px;
      font-weight: 600;
    }
    .whatif-diff-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: var(--radius);
      background: var(--bg-surface);
      border: 1.5px solid var(--warning);
      box-shadow: var(--shadow-sm);
    }
    .whatif-compare {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 12px;
    }
    .whatif-before {
      color: var(--text-secondary);
    }
    .whatif-after {
      font-weight: 700;
      color: var(--text-primary);
    }
    .whatif-changed {
      color: var(--warning);
    }
    .workbench-grid {
      display: grid;
      grid-template-columns: minmax(0, 8fr) minmax(320px, 4fr);
      gap: 18px;
      align-items: start;
    }
    .workbench-grid-expanded {
      grid-template-columns: 1fr;
    }
    .workbench-sidebar {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .view-switcher {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      border-radius: 10px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .view-tab {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .view-tab-active {
      background: var(--bg-surface);
      color: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .quick-builder {
      padding: 12px 14px;
    }
    .quick-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .code-editor {
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 1.5;
      tab-size: 2;
    }
    .inline-trace-card {
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
    }
    .inline-trace-hit {
      border-color: var(--accent);
    }
    .empty-hint-box {
      padding: 12px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      border: 1px dashed var(--border-strong);
    }
    .outcome-banner {
      padding: 14px 16px;
      border-radius: var(--radius);
      border: 1px solid var(--border-subtle);
    }
    .outcome-approve { background: var(--success-bg); color: var(--on-success-bg); border-color: var(--success); }
    .outcome-warn { background: var(--warning-bg); color: var(--on-warning-bg); border-color: var(--warning); }
    .outcome-decline { background: var(--danger-bg); color: var(--on-danger-bg); border-color: var(--danger); }
    .preset-pill {
      padding: 4px 10px;
      border-radius: 9999px;
      border: 1px solid transparent;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .preset-danger { background: var(--danger-bg); color: var(--on-danger-bg); }
    .preset-warn { background: var(--warning-bg); color: var(--on-warning-bg); }
    .preset-ok { background: var(--success-bg); color: var(--on-success-bg); }
    .preset-neutral {
      background: var(--bg-surface-low);
      color: var(--text-primary);
      border-color: var(--border-subtle);
    }
    .preset-neutral:hover {
      border-color: var(--accent);
      color: var(--accent);
    }
    .trace-timeline {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .trace-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 10px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    @media (max-width: 1120px) {
      .workbench-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 720px) {
      .quick-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class PlaygroundPage implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly decisionRepo = inject(DecisionApiRepository);
  private readonly revisionRepo = inject(ModelRevisionApiRepository);
  readonly mandatorFacade = inject(MandatorFacade);
  readonly authoringFacade = inject(AuthoringFacade);
  readonly playgroundFacade = inject(PlaygroundFacade);
  readonly metadataFacade = inject(MetadataFacade);
  readonly onboardingFacade = inject(OnboardingFacade);

  readonly fraudTestCases = FRAUD_TEST_CASES;
  readonly mode = signal<SimulatorMode>('INLINE');
  readonly viewMode = signal<CanvasTab>('RULE_EDITOR');
  readonly selectedRevisionId = signal<string>('');
  readonly localError = signal<string | null>(null);
  readonly feedbackMessage = signal<string | null>(null);
  readonly ruleJsonStatus = signal<'VALID' | 'INVALID'>('VALID');
  readonly runningSuite = signal(false);
  readonly suiteResults = signal<{ testCase: FraudTestCase; result: EvaluationResult; passed: boolean }[]>([]);
  readonly suitePassedCount = computed(() => this.suiteResults().filter((r) => r.passed).length);

  // Workbench Ergonomics & What-If State
  readonly sidebarCollapsed = signal(false);
  readonly autoSimulate = signal(true);
  readonly savingRuleEdit = signal(false);
  readonly whatIfDraftRevision = signal<ModelRevision | null>(null);
  readonly whatIfBaselineResult = signal<EvaluationResult | null>(null);
  readonly whatIfEditedRuleId = signal<string | null>(null);
  private autoSimTimer: ReturnType<typeof setTimeout> | null = null;

  liveModelKey = 'pix.fraud';
  eventId = '';
  actualLabel = '';
  customTimestamp: string | null = null;
  recordEvent = true;

  quickRule: QuickRuleForm = {
    id: 'R-ALTO-VALOR',
    name: 'PIX acima de R$ 5.000',
    field: 'amount',
    operator: 'GREATER_THAN_OR_EQUALS',
    rawValue: '5000',
    decision: 'REVIEW',
    score: 60,
    reasonCode: 'HIGH_VALUE_PIX',
  };

  inlineRuleJson = '';

  factsJson = JSON.stringify(
    {
      amount: 6500.0,
      payer: { accountId: 'acc-1001' },
      payee: { pixKey: 'fornecedor@pix.br' },
      device: { country: 'BR', ip: '187.45.10.22' },
    },
    null,
    2
  );

  readonly availableOperators = computed(() => {
    const ops = this.metadataFacade.metadata()?.operators?.map((o) => o.code) ?? [];
    return ops.length > 0 ? ops : FALLBACK_OPERATORS;
  });

  /** Unified error message: never shows two stacked error alerts at the same time. */
  readonly activeError = computed(() => this.localError() ?? this.playgroundFacade.error());

  readonly activeRevision = computed<ModelRevision | null>(() => {
    if (this.mode() === 'INLINE') {
      return this.parseInlineRevisionSafely();
    }
    const revs = this.authoringFacade.revisions();
    return revs.find((r) => r.id === this.selectedRevisionId()) ?? revs[0] ?? null;
  });

  readonly effectiveTreeRevision = computed<ModelRevision | null>(() => {
    return this.whatIfDraftRevision() ?? this.activeRevision();
  });

  constructor() {
    this.applyRuleTemplate('FRAUD_SUITE');

    // Deep-link support from Catalog / Studio ("Simular" button -> /playground?revisionId=...&mode=PLAYGROUND)
    const initialRevisionId = this.route.snapshot.queryParamMap.get('revisionId');
    const initialMode = this.route.snapshot.queryParamMap.get('mode');
    if (initialRevisionId) {
      this.selectedRevisionId.set(initialRevisionId);
      this.mode.set(initialMode === 'LIVE' ? 'LIVE' : 'PLAYGROUND');
      this.viewMode.set('TREE');
    } else if (initialMode === 'PLAYGROUND' || initialMode === 'LIVE') {
      this.mode.set(initialMode);
      this.viewMode.set('TREE');
    }

    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      if (mandatorId) {
        void this.authoringFacade.loadRevisions(mandatorId);
      } else {
        this.selectedRevisionId.set('');
      }
    });

    effect(() => {
      const revisions = this.authoringFacade.revisions();
      const currentId = this.selectedRevisionId();
      const stillExists = revisions.some((r) => r.id === currentId);
      if (revisions.length > 0 && !stillExists) {
        const preferred = revisions.find((r) => r.status === 'CHAMPION') ?? revisions[0];
        this.selectedRevisionId.set(preferred.id);
        this.liveModelKey = preferred.key;
      } else if (revisions.length === 0 && currentId) {
        this.selectedRevisionId.set('');
      }
    });
  }

  ngOnDestroy(): void {
    this.clearAutoSimTimer();
  }

  toggleAutoSimulate(): void {
    this.autoSimulate.update((v) => !v);
    if (!this.autoSimulate()) {
      this.clearAutoSimTimer();
    }
  }

  onFactsJsonChanged(): void {
    this.clearAllErrors();
    this.scheduleAutoSimulate();
  }

  setMode(next: SimulatorMode): void {
    this.mode.set(next);
    this.clearWhatIfState();
    this.clearAllErrors();
    if (next === 'INLINE') {
      this.viewMode.set('RULE_EDITOR');
    } else if (this.viewMode() === 'RULE_EDITOR') {
      this.viewMode.set('TREE');
    }
  }

  onRevisionChange(revisionId: string): void {
    this.selectedRevisionId.set(revisionId);
    this.clearWhatIfState();
    const rev = this.authoringFacade.revisions().find((r) => r.id === revisionId);
    if (rev) {
      this.liveModelKey = rev.key;
    }
    this.clearAllErrors();
    this.scheduleAutoSimulate();
  }

  clearAllErrors(): void {
    this.localError.set(null);
    this.playgroundFacade.clearErrors();
  }

  clearAll(): void {
    this.localError.set(null);
    this.playgroundFacade.clear();
  }

  async provisionPixDemo(): Promise<void> {
    this.clearAllErrors();
    await this.onboardingFacade.provisionPixDemoScenario();
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (mandatorId) {
      await this.authoringFacade.loadRevisions(mandatorId);
    }
  }

  applyRuleTemplate(template: 'FRAUD_SUITE' | 'SIMPLE' | 'COMPOUND' | 'MULTI_SCORE'): void {
    this.clearAllErrors();
    let payload: Record<string, unknown>;
    if (template === 'FRAUD_SUITE') {
      payload = FRAUD_SUITE_INLINE_MODEL;
    } else if (template === 'SIMPLE') {
      this.quickRule = {
        id: 'R-ALTO-VALOR',
        name: 'PIX acima de R$ 5.000',
        field: 'amount',
        operator: 'GREATER_THAN_OR_EQUALS',
        rawValue: '5000',
        decision: 'REVIEW',
        score: 60,
        reasonCode: 'HIGH_VALUE_PIX',
      };
      payload = {
        defaultDecision: 'APPROVE',
        rules: [this.buildQuickRuleObject()],
      };
    } else if (template === 'COMPOUND') {
      payload = {
        defaultDecision: 'APPROVE',
        rules: [
          {
            id: 'R-ESTRANGEIRO-ALTO',
            name: 'PIX > R$ 5.000 fora do Brasil',
            priority: 100,
            mode: 'ACTIVE',
            condition: {
              type: 'GROUP',
              operator: 'AND',
              children: [
                { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN', value: 5000 },
                { type: 'CONDITION', field: 'device.country', operator: 'NOT_EQUALS', value: 'BR' },
              ],
            },
            score: 95,
            scoreMode: 'ADD',
            decision: 'DECLINE',
            reasonCodes: ['FOREIGN_HIGH_VALUE'],
          },
        ],
      };
    } else {
      payload = {
        defaultDecision: 'APPROVE',
        rules: [
          {
            id: 'R-ALTO-VALOR',
            name: 'Valor elevado (>= R$ 5.000)',
            priority: 100,
            mode: 'ACTIVE',
            condition: { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 5000 },
            score: 55,
            scoreMode: 'ADD',
            decision: 'REVIEW',
            reasonCodes: ['HIGH_VALUE'],
          },
          {
            id: 'R-PAIS-RISCO',
            name: 'Dispositivo fora do Brasil',
            priority: 90,
            mode: 'ACTIVE',
            condition: { type: 'CONDITION', field: 'device.country', operator: 'NOT_EQUALS', value: 'BR' },
            score: 40,
            scoreMode: 'ADD',
            decision: 'CHALLENGE',
            reasonCodes: ['FOREIGN_DEVICE'],
          },
        ],
        finalRules: [
          {
            id: 'FR-SCORE-CRITICO',
            name: 'Bloquear se Score >= 85',
            priority: 100,
            enabled: true,
            condition: { type: 'CONDITION', field: '_score', operator: 'GREATER_THAN_OR_EQUALS', value: 85 },
            decision: 'DECLINE',
            reasonCodes: ['SCORE_CRITICAL'],
          },
        ],
      };
    }

    this.inlineRuleJson = JSON.stringify(payload, null, 2);
    this.ruleJsonStatus.set('VALID');
    this.syncJsonToQuickRule();
  }

  syncQuickRuleToJson(): void {
    this.clearAllErrors();
    try {
      const parsed = JSON.parse(this.inlineRuleJson) as Record<string, unknown>;
      const updatedRule = this.buildQuickRuleObject();

      if (Array.isArray(parsed['rules']) && parsed['rules'].length > 0) {
        const nextRules = [...(parsed['rules'] as unknown[])];
        nextRules[0] = updatedRule;
        parsed['rules'] = nextRules;
        this.inlineRuleJson = JSON.stringify(parsed, null, 2);
      } else {
        this.inlineRuleJson = JSON.stringify(
          { defaultDecision: 'APPROVE', rules: [updatedRule] },
          null,
          2
        );
      }
      this.ruleJsonStatus.set('VALID');
      this.scheduleAutoSimulate();
    } catch {
      this.inlineRuleJson = JSON.stringify(
        { defaultDecision: 'APPROVE', rules: [this.buildQuickRuleObject()] },
        null,
        2
      );
      this.ruleJsonStatus.set('VALID');
      this.scheduleAutoSimulate();
    }
  }

  onRuleJsonChanged(): void {
    this.clearAllErrors();
    try {
      JSON.parse(this.inlineRuleJson);
      this.ruleJsonStatus.set('VALID');
      this.syncJsonToQuickRule();
      this.scheduleAutoSimulate();
    } catch {
      this.ruleJsonStatus.set('INVALID');
    }
  }

  formatRuleJson(): void {
    try {
      this.inlineRuleJson = JSON.stringify(JSON.parse(this.inlineRuleJson), null, 2);
      this.ruleJsonStatus.set('VALID');
      this.clearAllErrors();
    } catch {
      this.ruleJsonStatus.set('INVALID');
      this.localError.set('JSON da regra inválido. Verifique chaves, vírgulas e aspas.');
    }
  }

  formatFactsJson(): void {
    try {
      this.factsJson = JSON.stringify(JSON.parse(this.factsJson), null, 2);
      this.clearAllErrors();
    } catch {
      this.localError.set('JSON do payload de entrada inválido. Verifique a sintaxe.');
    }
  }

  parsedFactsPreview(): Record<string, unknown> | null {
    try {
      return JSON.parse(this.factsJson) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  loadFraudSample(): void {
    this.eventId = `tx-fraud-${Date.now()}`;
    this.actualLabel = 'FRAUD';
    this.factsJson = JSON.stringify(
      {
        amount: 8900.0,
        payer: { accountId: 'acc-1001' },
        payee: { pixKey: 'fraude@evil-bank.com' },
        device: { country: 'RU', ip: '198.51.100.42' },
      },
      null,
      2
    );
    void this.run();
  }

  loadReviewSample(): void {
    this.eventId = `tx-review-${Date.now()}`;
    this.actualLabel = 'GENUINE';
    this.factsJson = JSON.stringify(
      {
        amount: 5400.0,
        payer: { accountId: 'acc-1001' },
        payee: { pixKey: 'fornecedor@pix.br' },
        device: { country: 'BR', ip: '177.22.14.8' },
      },
      null,
      2
    );
    void this.run();
  }

  loadLegitSample(): void {
    this.eventId = `tx-legit-${Date.now()}`;
    this.actualLabel = 'GENUINE';
    this.factsJson = JSON.stringify(
      {
        amount: 145.5,
        payer: { accountId: 'acc-regular' },
        payee: { pixKey: 'padaria@pix.br' },
        device: { country: 'BR', ip: '177.22.14.8' },
      },
      null,
      2
    );
    void this.run();
  }

  loadFraudTestCase(sc: FraudTestCase): void {
    this.eventId = `${sc.id}-${Date.now()}`;
    this.actualLabel = sc.actualLabel;
    this.customTimestamp = sc.timestampIso ?? null;
    this.factsJson = JSON.stringify(sc.facts, null, 2);
    void this.run();
  }

  inspectSuiteRow(row: { testCase: FraudTestCase; result: EvaluationResult; passed: boolean }): void {
    this.factsJson = JSON.stringify(row.testCase.facts, null, 2);
    this.customTimestamp = row.testCase.timestampIso ?? null;
    this.playgroundFacade.result.set(row.result);
    this.viewMode.set('BPMN');
  }

  async runFraudSuite(): Promise<void> {
    this.clearAllErrors();
    this.runningSuite.set(true);
    const rows: { testCase: FraudTestCase; result: EvaluationResult; passed: boolean }[] = [];

    try {
      const currentMode = this.mode();
      const inlineRevision = currentMode === 'INLINE' ? this.parseInlineRevisionSafely() : null;
      if (currentMode === 'INLINE' && !inlineRevision) {
        this.localError.set('JSON da regra inválido. Corrija a sintaxe antes de rodar a bateria.');
        return;
      }

      const mandatorId = this.mandatorFacade.selectedMandatorId();
      if (currentMode !== 'INLINE' && !mandatorId) {
        this.localError.set('Selecione um Mandator no topo ou alterne para o modo "Regra + JSON (Sandbox)".');
        return;
      }
      if (currentMode === 'PLAYGROUND' && !this.selectedRevisionId()) {
        this.localError.set('Selecione uma revisão salva ou rode a bateria no modo "Regra + JSON (Sandbox)".');
        return;
      }

      for (const tc of this.fraudTestCases) {
        const req = {
          eventId: `${tc.id}-${Date.now()}`,
          timestamp: tc.timestampIso ?? new Date().toISOString(),
          facts: tc.facts,
          actualLabel: tc.actualLabel,
        };

        let res: EvaluationResult;
        if (currentMode === 'INLINE' && inlineRevision) {
          res = await firstValueFrom(this.decisionRepo.evaluateInlineSandbox(inlineRevision, req));
        } else if (currentMode === 'PLAYGROUND' && mandatorId) {
          res = await firstValueFrom(this.decisionRepo.evaluatePlayground(mandatorId, this.selectedRevisionId(), req));
        } else {
          res = await firstValueFrom(
            this.decisionRepo.evaluateLive(mandatorId!, this.liveModelKey.trim(), req, false, 'FULL')
          );
        }

        const passed = res.decision !== null && tc.expectedDecisions.includes(res.decision);
        rows.push({ testCase: tc, result: res, passed });
      }

      this.suiteResults.set(rows);
      if (rows.length > 0) {
        this.playgroundFacade.result.set(rows[0].result);
      }
    } catch (err: any) {
      this.localError.set(err?.error?.detail ?? 'Erro ao executar a bateria de testes antifraude.');
    } finally {
      this.runningSuite.set(false);
    }
  }

  async run(): Promise<void> {
    this.clearAllErrors();

    let parsedFacts: Record<string, unknown>;
    try {
      parsedFacts = JSON.parse(this.factsJson);
    } catch {
      this.localError.set('JSON do payload de entrada inválido. Verifique a sintaxe antes de simular.');
      return;
    }

    const request = {
      eventId: this.eventId.trim() || `sim-${Date.now()}`,
      timestamp: this.customTimestamp ?? new Date().toISOString(),
      facts: parsedFacts,
      actualLabel: this.actualLabel.trim() || null,
    };

    const whatIfRev = this.whatIfDraftRevision();
    if (whatIfRev) {
      await this.playgroundFacade.evaluateInlineSandbox(whatIfRev, request);
      return;
    }

    if (this.mode() === 'INLINE') {
      const revision = this.parseInlineRevisionSafely();
      if (!revision) {
        this.localError.set('JSON da regra inválido. Corrija a sintaxe ou clique em um dos modelos prontos.');
        return;
      }
      await this.playgroundFacade.evaluateInlineSandbox(revision, request);
      return;
    }

    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) {
      this.localError.set('Selecione um Mandator no topo ou alterne para o modo "Regra + JSON (Sandbox)".');
      return;
    }

    if (this.mode() === 'PLAYGROUND') {
      const revId = this.selectedRevisionId();
      if (!revId) {
        this.localError.set('Nenhuma revisão disponível neste Mandator. Provisione o cenário PIX ou use o Sandbox (Regra + JSON).');
        return;
      }
      await this.playgroundFacade.evaluatePlayground(mandatorId, revId, request);
    } else {
      if (!this.liveModelKey.trim()) {
        this.localError.set('Informe a Model Key do Champion ativo (ex.: pix.fraud).');
        return;
      }
      await this.playgroundFacade.evaluateLive(
        mandatorId,
        this.liveModelKey.trim(),
        request,
        this.recordEvent,
        'FULL'
      );
    }
  }

  async onTreeRuleTestWhatIf(event: RuleQuickEditEvent): Promise<void> {
    this.clearAllErrors();
    this.feedbackMessage.set(null);

    if (this.mode() === 'INLINE') {
      const baseRev = this.parseInlineRevisionSafely();
      if (!baseRev) {
        this.localError.set('JSON da regra inválido no Sandbox.');
        return;
      }
      const nextRules = baseRev.rules.map((r) =>
        r.id === event.originalRuleId ? event.updatedRule : r
      );
      try {
        const raw = JSON.parse(this.inlineRuleJson) as Record<string, unknown>;
        if (Array.isArray(raw['rules'])) {
          raw['rules'] = nextRules;
          this.inlineRuleJson = JSON.stringify(raw, null, 2);
        } else {
          this.inlineRuleJson = JSON.stringify({ ...baseRev, rules: nextRules }, null, 2);
        }
        this.ruleJsonStatus.set('VALID');
        this.syncJsonToQuickRule();
        this.feedbackMessage.set(`Regra ${event.originalRuleId} atualizada no Sandbox e re-simulada.`);
        await this.run();
      } catch {
        this.localError.set('Não foi possível atualizar o JSON da regra.');
      }
      return;
    }

    const baseRev = this.effectiveTreeRevision();
    if (!baseRev) {
      this.localError.set('Nenhuma revisão ativa para simular What-If.');
      return;
    }

    if (!this.whatIfBaselineResult() && this.playgroundFacade.result()) {
      this.whatIfBaselineResult.set(structuredClone(this.playgroundFacade.result()!));
    }

    const updatedRev = this.replaceRuleInRevision(baseRev, event.originalRuleId, event.updatedRule);
    this.whatIfDraftRevision.set(updatedRev);
    this.whatIfEditedRuleId.set(event.originalRuleId);
    await this.run();
  }

  async onTreeRuleSaveToChallenger(event: RuleQuickEditEvent): Promise<void> {
    const baseRev = this.activeRevision();
    if (!baseRev || baseRev.status !== 'CHALLENGER') {
      this.localError.set('Apenas revisões em status CHALLENGER podem ser editadas diretamente.');
      return;
    }
    const updatedRev = this.replaceRuleInRevision(baseRev, event.originalRuleId, event.updatedRule);
    await this.saveDraftToChallenger(updatedRev, event.originalRuleId);
  }

  async onTreeRuleCloneAsChallenger(event: RuleQuickEditEvent): Promise<void> {
    const baseRev = this.activeRevision();
    if (!baseRev) {
      this.localError.set('Nenhuma revisão selecionada para clonar.');
      return;
    }
    const updatedRev = this.replaceRuleInRevision(baseRev, event.originalRuleId, event.updatedRule);
    await this.cloneRevisionWithDraft(baseRev, updatedRev, event.originalRuleId);
  }

  async persistActiveWhatIfToChallenger(): Promise<void> {
    const draft = this.whatIfDraftRevision();
    if (!draft) return;
    await this.saveDraftToChallenger(draft, this.whatIfEditedRuleId() ?? 'regra');
  }

  async cloneActiveWhatIfAsChallenger(): Promise<void> {
    const baseRev = this.activeRevision();
    const draft = this.whatIfDraftRevision();
    if (!baseRev || !draft) return;
    await this.cloneRevisionWithDraft(baseRev, draft, this.whatIfEditedRuleId() ?? 'regra');
  }

  discardWhatIf(): void {
    const baseline = this.whatIfBaselineResult();
    this.clearWhatIfState();
    if (baseline) {
      this.playgroundFacade.result.set(baseline);
    } else {
      void this.run();
    }
  }

  private async saveDraftToChallenger(updatedRev: ModelRevision, ruleId: string): Promise<void> {
    this.savingRuleEdit.set(true);
    this.clearAllErrors();
    try {
      const saved = await firstValueFrom(
        this.revisionRepo.updateChallenger(updatedRev.mandatorId, updatedRev.id, updatedRev)
      );
      await this.authoringFacade.loadRevisions(updatedRev.mandatorId);
      this.selectedRevisionId.set(saved.id);
      this.clearWhatIfState();
      this.feedbackMessage.set(`Regra ${ruleId} salva no Challenger ${saved.key} v${saved.version}.`);
      await this.run();
    } catch (err: any) {
      this.localError.set(err?.error?.detail ?? 'Erro ao salvar alteração no Challenger.');
    } finally {
      this.savingRuleEdit.set(false);
    }
  }

  private async cloneRevisionWithDraft(
    sourceRev: ModelRevision,
    modifiedDraft: ModelRevision,
    ruleId: string
  ): Promise<void> {
    this.savingRuleEdit.set(true);
    this.clearAllErrors();
    try {
      const cloned = await firstValueFrom(this.revisionRepo.clone(sourceRev.mandatorId, sourceRev.id));
      const merged: ModelRevision = {
        ...cloned,
        rules: modifiedDraft.rules,
      };
      const saved = await firstValueFrom(
        this.revisionRepo.updateChallenger(cloned.mandatorId, cloned.id, merged)
      );
      await this.authoringFacade.loadRevisions(cloned.mandatorId);
      this.mode.set('PLAYGROUND');
      this.selectedRevisionId.set(saved.id);
      this.viewMode.set('TREE');
      this.clearWhatIfState();
      this.feedbackMessage.set(
        `Champion clonado para novo Challenger ${saved.key} v${saved.version} com a alteração na regra ${ruleId}.`
      );
      await this.run();
    } catch (err: any) {
      this.localError.set(err?.error?.detail ?? 'Erro ao clonar Champion como Challenger.');
    } finally {
      this.savingRuleEdit.set(false);
    }
  }

  private replaceRuleInRevision(
    source: ModelRevision,
    originalRuleId: string,
    updatedRule: RuleDefinition
  ): ModelRevision {
    const cloned = structuredClone(source);
    cloned.rules = cloned.rules.map((r) => (r.id === originalRuleId ? updatedRule : r));
    return cloned;
  }

  private clearWhatIfState(): void {
    this.whatIfDraftRevision.set(null);
    this.whatIfBaselineResult.set(null);
    this.whatIfEditedRuleId.set(null);
  }

  private scheduleAutoSimulate(): void {
    if (!this.autoSimulate()) return;
    // Safety guard: never auto-trigger Live mode when persisting events/counters while typing
    if (this.mode() === 'LIVE' && this.recordEvent) return;
    this.clearAutoSimTimer();
    this.autoSimTimer = setTimeout(() => {
      this.autoSimTimer = null;
      try {
        JSON.parse(this.factsJson);
      } catch {
        return;
      }
      if (this.mode() === 'INLINE' && this.ruleJsonStatus() === 'INVALID') {
        return;
      }
      void this.run();
    }, 450);
  }

  private clearAutoSimTimer(): void {
    if (this.autoSimTimer !== null) {
      clearTimeout(this.autoSimTimer);
      this.autoSimTimer = null;
    }
  }

  outcomeBannerClass(decision: string | null): string {
    if (decision === 'APPROVE' || decision === 'ALLOW') return 'outcome-approve';
    if (decision === 'DECLINE' || decision === 'BLOCK') return 'outcome-decline';
    return 'outcome-warn';
  }

  outcomeIcon(decision: string | null): string {
    if (decision === 'APPROVE' || decision === 'ALLOW') return 'verified_user';
    if (decision === 'DECLINE' || decision === 'BLOCK') return 'block';
    return 'gpp_maybe';
  }

  formatLatency(micros: number): string {
    return micros >= 1000 ? `${(micros / 1000).toFixed(2)} ms` : `${micros} µs`;
  }

  private buildQuickRuleObject(): RuleDefinition {
    return {
      id: this.quickRule.id.trim() || 'R-INLINE-1',
      name: this.quickRule.name.trim() || 'Regra Inline',
      description: null,
      priority: 100,
      mode: 'ACTIVE',
      validFrom: null,
      validUntil: null,
      condition: {
        type: 'CONDITION',
        field: this.quickRule.field.trim() || 'amount',
        operator: this.quickRule.operator || 'GREATER_THAN_OR_EQUALS',
        value: this.parseSmartValue(this.quickRule.rawValue),
      },
      score: Number.isFinite(Number(this.quickRule.score)) ? Number(this.quickRule.score) : 50,
      scoreMode: 'ADD',
      decision: this.quickRule.decision || 'REVIEW',
      reasonCodes: [this.quickRule.reasonCode.trim() || 'INLINE_MATCH'],
      output: {},
    };
  }

  private syncJsonToQuickRule(): void {
    try {
      const parsed = JSON.parse(this.inlineRuleJson) as Record<string, unknown>;
      const firstRule = Array.isArray(parsed['rules'])
        ? (parsed['rules'][0] as Record<string, unknown> | undefined)
        : (parsed['condition'] ? parsed : undefined);

      if (!firstRule) return;
      const cond = firstRule['condition'] as Record<string, unknown> | undefined;
      if (!cond || cond['type'] !== 'CONDITION') return;

      this.quickRule = {
        id: String(firstRule['id'] ?? 'R-INLINE-1'),
        name: String(firstRule['name'] ?? 'Regra Inline'),
        field: String(cond['field'] ?? 'amount'),
        operator: String(cond['operator'] ?? 'GREATER_THAN_OR_EQUALS'),
        rawValue: cond['value'] === undefined || cond['value'] === null
          ? ''
          : (typeof cond['value'] === 'object' ? JSON.stringify(cond['value']) : String(cond['value'])),
        decision: String(firstRule['decision'] ?? 'REVIEW'),
        score: Number(firstRule['score'] ?? 50),
        reasonCode: Array.isArray(firstRule['reasonCodes']) && firstRule['reasonCodes'].length > 0
          ? String(firstRule['reasonCodes'][0])
          : 'INLINE_MATCH',
      };
    } catch {
      // Ignore while user is mid-typing invalid JSON
    }
  }

  private parseSmartValue(raw: string): unknown {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed === 'null') return null;
    if (!Number.isNaN(Number(trimmed)) && trimmed !== '') {
      return Number(trimmed);
    }
    if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }

  private parseInlineRevisionSafely(): ModelRevision | null {
    try {
      const raw = JSON.parse(this.inlineRuleJson) as Record<string, unknown>;
      const mandatorId = this.mandatorFacade.selectedMandatorId() || 'sandbox';

      // Allow pasting either: (1) a single Rule object, (2) concise { defaultDecision, rules, finalRules }, or (3) full ModelRevision
      const isSingleRule = !!raw['condition'] && !Array.isArray(raw['rules']);
      const rules = isSingleRule
        ? [raw as unknown as RuleDefinition]
        : (Array.isArray(raw['rules']) ? (raw['rules'] as RuleDefinition[]) : []);

      const decisions = Array.isArray(raw['decisions']) && raw['decisions'].length > 0
        ? (raw['decisions'] as ModelRevision['decisions'])
        : DEFAULT_DECISIONS;

      return {
        id: String(raw['id'] ?? 'sandbox-inline-v1'),
        mandatorId: String(raw['mandatorId'] ?? mandatorId),
        key: String(raw['key'] ?? 'sandbox.inline'),
        name: String(raw['name'] ?? 'Sandbox Regra + JSON'),
        description: raw['description'] ? String(raw['description']) : 'Avaliação stateless em memória',
        version: Number(raw['version'] ?? 1),
        status: (raw['status'] as ModelRevision['status']) ?? 'CHALLENGER',
        executionStrategy: String(raw['executionStrategy'] ?? 'ALL_MATCHES'),
        attributes: Array.isArray(raw['attributes']) ? (raw['attributes'] as ModelRevision['attributes']) : [],
        decisions,
        defaultDecision: String(raw['defaultDecision'] ?? decisions[0]?.code ?? 'APPROVE'),
        counters: Array.isArray(raw['counters']) ? (raw['counters'] as ModelRevision['counters']) : [],
        precedents: Array.isArray(raw['precedents']) ? (raw['precedents'] as ModelRevision['precedents']) : [],
        rules,
        finalRules: Array.isArray(raw['finalRules']) ? (raw['finalRules'] as ModelRevision['finalRules']) : [],
        defaultOutput: (raw['defaultOutput'] as Record<string, unknown>) ?? {},
      };
    } catch {
      return null;
    }
  }
}
