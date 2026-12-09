import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MandatorFacade } from '../../application/mandator.facade';
import { AuthoringFacade } from '../../application/authoring.facade';
import { MetadataFacade } from '../../application/metadata.facade';
import { SecurityFacade } from '../../application/security.facade';
import { ScaleFacade } from '../../application/scale.facade';
import { ToastService } from '../../application/toast.service';
import { ReferenceListApiRepository } from '../../infrastructure/reference-list-api.repository';
import { ModelRevisionApiRepository } from '../../infrastructure/model-revision-api.repository';
import { DecisionApiRepository } from '../../infrastructure/decision-api.repository';
import {
  ConditionNode,
  createDefaultConditionGroup,
  createDefaultConditionLeaf,
} from '../../domain/condition.models';
import { EvaluationResult } from '../../domain/evaluation.models';
import { FRAUD_TEST_CASES, FraudTestCase } from '../../domain/fraud-test-scenarios.data';
import {
  AttributeDefinition,
  CounterDefinition,
  FinalRuleDefinition,
  ModelRevision,
  PrecedentDefinition,
  RuleDefinition,
} from '../../domain/revision.models';
import { DecisionDefinition } from '../../domain/metadata.models';
import { ConditionTreeBuilderComponent } from '../components/condition-tree-builder.component';
import { InfoTipComponent } from '../components/info-tip.component';

interface WizardListDraft {
  name: string;
  description: string;
  caseInsensitive: boolean;
  entriesText: string;
}

interface WizardStepMeta {
  num: number;
  short: string;
  title: string;
  icon: string;
}

const WIZARD_STEPS: WizardStepMeta[] = [
  { num: 1, short: 'Mandator', title: 'Mandator & Segurança', icon: 'shield' },
  { num: 2, short: 'Listas', title: 'Masterdata (Listas O(1))', icon: 'list_alt' },
  { num: 3, short: 'Modelo', title: 'Modelo, Atributos & Decisões', icon: 'schema' },
  { num: 4, short: 'Profiling', title: 'Profiling (Counters & Precedents)', icon: 'speed' },
  { num: 5, short: 'Regras', title: 'Regras Padrão (Rule Set)', icon: 'rule' },
  { num: 6, short: 'Final Rules', title: 'Final Rules (Pós-Score)', icon: 'gavel' },
  { num: 7, short: 'Go-Live', title: 'Simular, Salvar & Go-Live', icon: 'rocket_launch' },
];

@Component({
  selector: 'ygg-setup-wizard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConditionTreeBuilderComponent, InfoTipComponent],
  template: `
    <!-- Top Banner -->
    <div class="row" style="margin-bottom: 16px; align-items: flex-end; gap: 12px; flex-wrap: wrap;">
      <div>
        <div class="row" style="gap: 8px;">
          <h1 style="margin: 0; font-size: 24px;">Wizard Completo de Configuração</h1>
          <span class="badge badge-champion mono">PASSO {{ step() }} DE 7</span>
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Configure do zero até o Go-Live seguindo toda a hierarquia Safer Payments / Yggdrasil:
          Mandator → Masterdata → Modelo → Profiling → Regras → Final Rules → Champion.
        </p>
      </div>
      <span class="spacer"></span>
      <button type="button" class="btn" (click)="prefillCompletePixPreset()">
        <span class="material-symbols-outlined" style="font-size: 16px;">auto_fix_high</span>
        Preencher Exemplo PIX Antifraude
      </button>
    </div>

    <!-- Horizontal 7-Step Progress Stepper -->
    <nav class="wizard-stepper card" aria-label="Etapas do Wizard">
      @for (s of steps; track s.num) {
        <button
          type="button"
          class="step-item"
          [class.step-current]="step() === s.num"
          [class.step-done]="step() > s.num"
          (click)="goToStep(s.num)"
        >
          <span class="step-circle mono">
            @if (step() > s.num) {
              <span class="material-symbols-outlined" style="font-size: 15px;">check</span>
            } @else {
              {{ s.num }}
            }
          </span>
          <span class="step-text">{{ s.short }}</span>
        </button>
      }
    </nav>

    <!-- Main Step Card -->
    <div class="card wizard-body">
      <div class="row" style="justify-content: space-between; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--border-subtle);">
        <div class="row" style="gap: 10px;">
          <span class="material-symbols-outlined" style="color: var(--accent); font-size: 22px;">{{ currentStepMeta().icon }}</span>
          <div>
            <h2 style="margin: 0; font-size: 18px;">Passo {{ step() }} · {{ currentStepMeta().title }}</h2>
          </div>
        </div>
        <div class="row" style="gap: 6px;">
          @if (step() > 1) {
            <button type="button" class="btn btn-sm" (click)="prevStep()">← Anterior</button>
          }
          @if (step() < 7) {
            <button type="button" class="btn btn-primary btn-sm" (click)="nextStep()">Próximo →</button>
          }
        </div>
      </div>

      <!-- ========================================================= -->
      <!-- STEP 1: MANDATOR, 4-EYES, API KEY & WEBHOOK               -->
      <!-- ========================================================= -->
      @if (step() === 1) {
        <div class="grid-2" style="gap: 18px;">
          <div style="display: flex; flex-direction: column; gap: 12px;">
            <div class="row" style="gap: 6px;">
              <strong>1.1 Identidade do Mandator (Tenant Isolado)</strong>
              <ygg-info-tip term="mandator" />
            </div>

            @if (mandatorFacade.mandators().length > 0) {
              <div>
                <label class="field-label">Reaproveitar Mandator existente (opcional)</label>
                <select class="select" (change)="pickExistingMandator($any($event.target).value)">
                  <option value="">— Criar novo ou selecionar existente —</option>
                  @for (m of mandatorFacade.mandators(); track m.id) {
                    <option [value]="m.id" [selected]="m.id === mandatorId">{{ m.name }} ({{ m.id }})</option>
                  }
                </select>
              </div>
            }

            <div class="grid-2" style="gap: 10px;">
              <div>
                <label class="field-label">ID do Mandator (slug) *</label>
                <input class="input mono" [(ngModel)]="mandatorId" placeholder="ex.: banco-pix" />
              </div>
              <div>
                <label class="field-label">Nome *</label>
                <input class="input" [(ngModel)]="mandatorName" placeholder="ex.: Banco PIX Produção" />
              </div>
            </div>

            <div>
              <label class="field-label">Descrição</label>
              <input class="input" [(ngModel)]="mandatorDescription" placeholder="Domínio antifraude PIX em tempo real" />
            </div>

            <div class="card-recessed" style="display: flex; flex-direction: column; gap: 8px;">
              <label class="row" style="cursor: pointer;">
                <input type="checkbox" [(ngModel)]="mandatorActive" />
                <span>Mandator ativo para receber avaliações</span>
              </label>
              <div class="row" style="gap: 6px;">
                <label class="row" style="cursor: pointer;">
                  <input type="checkbox" [(ngModel)]="dualControlEnabled" />
                  <span><strong>Política 4-Olhos (Dual-Control)</strong>: exigir 2º aprovador para Go-Live</span>
                </label>
                <ygg-info-tip term="dualControl" />
              </div>
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 12px;">
            <div class="row" style="gap: 6px;">
              <strong>1.2 Segurança &amp; Integração (Opcional)</strong>
              <ygg-info-tip term="webhooksOutbox" align="right" />
            </div>

            <div class="card-recessed" style="display: flex; flex-direction: column; gap: 10px;">
              <label class="row" style="cursor: pointer;">
                <input type="checkbox" [(ngModel)]="createRuntimeApiKey" />
                <span><strong>Gerar X-API-Key de Runtime</strong> ao finalizar o Wizard</span>
              </label>
              @if (createRuntimeApiKey) {
                <div>
                  <label class="field-label">Nome da API Key</label>
                  <input class="input mono" [(ngModel)]="apiKeyName" placeholder="ex.: gateway-pagamentos-prod" />
                </div>
              }
            </div>

            <div class="card-recessed" style="display: flex; flex-direction: column; gap: 10px;">
              <label class="row" style="cursor: pointer;">
                <input type="checkbox" [(ngModel)]="configureWebhook" />
                <span><strong>Configurar Webhook Outbox (HMAC-SHA256)</strong></span>
              </label>
              @if (configureWebhook) {
                <div class="grid-2" style="gap: 8px;">
                  <div>
                    <label class="field-label">Nome do Webhook</label>
                    <input class="input" [(ngModel)]="webhookName" placeholder="Alertas Fraude" />
                  </div>
                  <div>
                    <label class="field-label">Decisões (vírgula)</label>
                    <input class="input mono" [(ngModel)]="webhookDecisionsCsv" placeholder="DECLINE, REVIEW" />
                  </div>
                </div>
                <div>
                  <label class="field-label">URL de Destino</label>
                  <input class="input mono" [(ngModel)]="webhookUrl" placeholder="https://seu-sistema/webhooks/yggdrasil" />
                </div>
                <div>
                  <label class="field-label">HMAC Secret (opcional)</label>
                  <input class="input mono" [(ngModel)]="webhookSecret" placeholder="segredo-compartilhado-sha256" />
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ========================================================= -->
      <!-- STEP 2: MASTERDATA (REFERENCE LISTS O(1))                 -->
      <!-- ========================================================= -->
      @if (step() === 2) {
        <div class="row" style="justify-content: space-between; margin-bottom: 12px; gap: 8px; flex-wrap: wrap;">
          <div class="row" style="gap: 6px;">
            <span class="muted" style="font-size: 13px;">
              Listas consultadas em O(1) via <code class="mono">IN_LIST</code> / <code class="mono">PREFIX_IN_LIST</code> sem precisar alterar regras.
            </span>
            <ygg-info-tip term="referenceLists" />
          </div>
          <div class="row" style="gap: 6px; flex-wrap: wrap;">
            <button type="button" class="btn btn-xs" (click)="addPresetList('DENYLIST')">+ Denylist PIX</button>
            <button type="button" class="btn btn-xs" (click)="addPresetList('COUNTRIES')">+ Países de Risco</button>
            <button type="button" class="btn btn-xs" (click)="addPresetList('ALLOWLIST')">+ Allowlist Corporativa</button>
            <button type="button" class="btn btn-primary btn-xs" (click)="addEmptyList()">+ Nova Lista</button>
          </div>
        </div>

        <div class="grid-2" style="gap: 14px;">
          @for (lst of referenceLists; track $index) {
            <div class="card-recessed" style="display: flex; flex-direction: column; gap: 8px;">
              <div class="row" style="gap: 8px;">
                <input class="input mono" style="flex: 1;" [(ngModel)]="lst.name" placeholder="nome_da_lista" />
                <label class="row" style="font-size: 11.5px;">
                  <input type="checkbox" [(ngModel)]="lst.caseInsensitive" />
                  <span>Case-insensitive</span>
                </label>
                <button type="button" class="btn btn-danger btn-xs" (click)="referenceLists.splice($index, 1)">×</button>
              </div>
              <input class="input" [(ngModel)]="lst.description" placeholder="Descrição da lista" />
              <textarea
                class="textarea mono"
                rows="4"
                [(ngModel)]="lst.entriesText"
                placeholder="Uma entrada por linha&#10;ex.: fraude@evil-bank.com"
                style="font-size: 12px;"
              ></textarea>
            </div>
          } @empty {
            <div class="card-recessed muted" style="grid-column: 1 / -1; text-align: center; padding: 28px;">
              Nenhuma lista adicionada (etapa opcional). Use os botões acima para adicionar listas ou clique em <strong>Próximo →</strong>.
            </div>
          }
        </div>
      }

      <!-- ========================================================= -->
      <!-- STEP 3: MODEL, ATTRIBUTES & DECISIONS                     -->
      <!-- ========================================================= -->
      @if (step() === 3) {
        <div class="grid-2" style="gap: 18px; margin-bottom: 18px;">
          <div style="display: flex; flex-direction: column; gap: 10px;">
            <div class="row" style="gap: 6px;">
              <strong>3.1 Identidade do Modelo / Árvore</strong>
              <ygg-info-tip term="decisionTree" />
            </div>
            <div class="grid-2" style="gap: 8px;">
              <div>
                <label class="field-label">Model Key (slug) *</label>
                <input class="input mono" [(ngModel)]="modelKey" placeholder="ex.: pix.fraud" />
              </div>
              <div>
                <label class="field-label">Nome do Modelo *</label>
                <input class="input" [(ngModel)]="modelName" placeholder="Antifraude PIX" />
              </div>
            </div>
            <div>
              <label class="field-label">Descrição</label>
              <input class="input" [(ngModel)]="modelDescription" placeholder="Modelo completo criado via Wizard" />
            </div>
            <div class="grid-2" style="gap: 8px;">
              <div>
                <label class="field-label">Estratégia de Execução</label>
                <select class="select mono" [(ngModel)]="executionStrategy">
                  <option value="ALL_MATCHES">ALL_MATCHES (avalia todas &amp; soma score)</option>
                  <option value="FIRST_MATCH">FIRST_MATCH (para na 1ª regra)</option>
                </select>
              </div>
              <div>
                <label class="field-label">Decisão Padrão (quando nada dispara)</label>
                <select class="select mono" [(ngModel)]="defaultDecision">
                  @for (d of decisions; track d.code) {
                    <option [value]="d.code">{{ d.code }} — {{ d.label }}</option>
                  }
                </select>
              </div>
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px;">
            <div class="row" style="justify-content: space-between;">
              <strong>3.2 Catálogo de Decisões &amp; Severidade</strong>
              <button type="button" class="btn btn-xs" (click)="addDecision()">+ Decisão</button>
            </div>
            <div style="display: flex; flex-direction: column; gap: 6px;">
              @for (d of decisions; track $index) {
                <div class="row" style="gap: 6px;">
                  <input class="input mono" style="width: 115px;" [(ngModel)]="d.code" placeholder="CODE" />
                  <input class="input" style="flex: 1;" [(ngModel)]="d.label" placeholder="Rótulo" />
                  <input class="input mono" type="number" style="width: 72px;" [(ngModel)]="d.severity" title="Severidade (maior vence)" />
                  <input type="color" [(ngModel)]="d.color" style="width: 32px; height: 32px; border: none; background: transparent; cursor: pointer;" />
                  <button type="button" class="btn btn-danger btn-xs" [disabled]="decisions.length <= 1" (click)="decisions.splice($index, 1)">×</button>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Attributes Catalog -->
        <div class="card-recessed">
          <div class="row" style="justify-content: space-between; margin-bottom: 10px; gap: 8px; flex-wrap: wrap;">
            <div>
              <strong>3.3 Atributos do Evento (Schema para Autocomplete)</strong>
              <span class="muted" style="font-size: 12px; margin-left: 8px;">({{ attributes.length }} atributos)</span>
            </div>
            <div class="row" style="gap: 6px;">
              <button type="button" class="btn btn-xs" (click)="loadAttributesPreset('PIX')">Preset PIX</button>
              <button type="button" class="btn btn-xs" (click)="loadAttributesPreset('CARD')">Preset Cartão</button>
              <button type="button" class="btn btn-primary btn-xs" (click)="addAttribute()">+ Atributo</button>
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 6px;">
            @for (attr of attributes; track $index) {
              <div class="row" style="gap: 6px; flex-wrap: wrap;">
                <input class="input mono" style="width: 190px;" [(ngModel)]="attr.name" placeholder="campo (ex: amount)" />
                <input class="input" style="flex: 1; min-width: 150px;" [(ngModel)]="attr.label" placeholder="Rótulo amigável" />
                <select class="select mono" style="width: 145px;" [(ngModel)]="attr.type">
                  <option value="NUMBER">NUMBER</option>
                  <option value="STRING">STRING</option>
                  <option value="BOOLEAN">BOOLEAN</option>
                  <option value="DATE">DATE</option>
                  <option value="IP_ADDRESS">IP_ADDRESS</option>
                  <option value="GEOLOCATION">GEOLOCATION</option>
                  <option value="LIST">LIST</option>
                </select>
                <label class="row" style="font-size: 11.5px;">
                  <input type="checkbox" [(ngModel)]="attr.required" />
                  <span>Obrig.</span>
                </label>
                <button type="button" class="btn btn-danger btn-xs" (click)="attributes.splice($index, 1)">×</button>
              </div>
            }
          </div>
        </div>
      }

      <!-- ========================================================= -->
      <!-- STEP 4: PROFILING IN RAM (COUNTERS & PRECEDENTS)          -->
      <!-- ========================================================= -->
      @if (step() === 4) {
        <div class="row" style="justify-content: space-between; margin-bottom: 14px; gap: 8px; flex-wrap: wrap;">
          <div class="row" style="gap: 8px;">
            <span class="muted" style="font-size: 13px;">
              Indicadores comportamentais calculados em RAM em uma única chamada coalescida (<code class="mono">findBatch</code>).
            </span>
            <ygg-info-tip term="counters" />
            <ygg-info-tip term="precedents" />
          </div>
          <div class="row" style="gap: 6px; flex-wrap: wrap;">
            <button type="button" class="btn btn-xs" (click)="addPixProfilingBundle()">+ Pacote Velocidade PIX (3 Counters + 2 Precedents)</button>
            <button type="button" class="btn btn-primary btn-xs" (click)="addCounter()">+ Counter</button>
            <button type="button" class="btn btn-primary btn-xs" (click)="addPrecedent()">+ Precedent</button>
          </div>
        </div>

        <!-- Counters -->
        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0;">Counters em Janela Deslizante ({{ counters.length }})</h4>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            @for (c of counters; track $index) {
              <div class="card-recessed" style="display: flex; flex-direction: column; gap: 8px;">
                <div class="row" style="gap: 6px; flex-wrap: wrap;">
                  <input class="input mono" style="width: 185px;" [(ngModel)]="c.name" placeholder="pix_count_10m" />
                  <input
                    class="input mono"
                    style="width: 190px;"
                    [ngModel]="joinCsv(c.indexFields)"
                    (ngModelChange)="c.indexFields = splitCsv($event)"
                    placeholder="index (ex: payer.accountId)"
                  />
                  <select class="select mono" style="width: 165px;" [(ngModel)]="c.aggregation">
                    @for (agg of counterAggregations(); track agg) {
                      <option [value]="agg">{{ agg }}</option>
                    }
                  </select>
                  <input class="input mono" style="width: 130px;" [(ngModel)]="c.valueField" placeholder="valueField (opc)" />
                  <input class="input mono" type="number" style="width: 95px;" [(ngModel)]="c.windowSeconds" title="Janela em segundos" />
                  <button type="button" class="btn btn-xs mono" (click)="c.windowSeconds = 600">10m</button>
                  <button type="button" class="btn btn-xs mono" (click)="c.windowSeconds = 3600">1h</button>
                  <button type="button" class="btn btn-xs mono" (click)="c.windowSeconds = 86400">24h</button>
                  <button type="button" class="btn btn-xs" (click)="c.filter = c.filter ? null : createGroup()">
                    {{ c.filter ? 'Remover Filtro' : '+ Filtro' }}
                  </button>
                  <button type="button" class="btn btn-danger btn-xs" (click)="counters.splice($index, 1)">×</button>
                </div>
                @if (c.filter) {
                  <ygg-condition-tree-builder
                    [node]="c.filter"
                    (nodeChange)="c.filter = $event"
                    [fieldSuggestions]="allFieldSuggestions()"
                  />
                }
              </div>
            } @empty {
              <div class="muted" style="font-size: 12.5px;">Nenhum Counter definido (opcional).</div>
            }
          </div>
        </div>

        <!-- Precedents -->
        <div>
          <h4 style="margin: 0 0 8px 0;">Precedents — Comparação com Evento Anterior ({{ precedents.length }})</h4>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            @for (p of precedents; track $index) {
              <div class="card-recessed" style="display: flex; flex-direction: column; gap: 8px;">
                <div class="row" style="gap: 6px; flex-wrap: wrap;">
                  <input class="input mono" style="width: 195px;" [(ngModel)]="p.name" placeholder="seconds_since_last_pix" />
                  <input
                    class="input mono"
                    style="width: 185px;"
                    [ngModel]="joinCsv(p.indexFields)"
                    (ngModelChange)="p.indexFields = splitCsv($event)"
                    placeholder="index (ex: payer.accountId)"
                  />
                  <select class="select mono" style="width: 220px;" [(ngModel)]="p.operation">
                    @for (op of precedentOperations(); track op) {
                      <option [value]="op">{{ op }}</option>
                    }
                  </select>
                  <input class="input mono" style="flex: 1; min-width: 130px;" [(ngModel)]="p.targetField" placeholder="targetField (ex: device.country)" />
                  <button type="button" class="btn btn-xs" (click)="p.filter = p.filter ? null : createGroup()">
                    {{ p.filter ? 'Remover Filtro' : '+ Filtro' }}
                  </button>
                  <button type="button" class="btn btn-danger btn-xs" (click)="precedents.splice($index, 1)">×</button>
                </div>
                @if (p.filter) {
                  <ygg-condition-tree-builder
                    [node]="p.filter"
                    (nodeChange)="p.filter = $event"
                    [fieldSuggestions]="allFieldSuggestions()"
                  />
                }
              </div>
            } @empty {
              <div class="muted" style="font-size: 12.5px;">Nenhum Precedent definido (opcional).</div>
            }
          </div>
        </div>
      }

      <!-- ========================================================= -->
      <!-- STEP 5: N STANDARD RULES (COMPACT MASTER-DETAIL!)         -->
      <!-- ========================================================= -->
      @if (step() === 5) {
        <div class="row" style="justify-content: space-between; margin-bottom: 12px; gap: 8px; flex-wrap: wrap;">
          <div class="row" style="gap: 6px; flex-wrap: wrap;">
            <strong style="font-size: 14px;">Regras do Modelo ({{ rules.length }})</strong>
            <button type="button" class="btn btn-xs" (click)="addWizardRulePreset('ALLOWLIST')">+ Allowlist</button>
            <button type="button" class="btn btn-xs" (click)="addWizardRulePreset('DENYLIST')">+ Denylist</button>
            <button type="button" class="btn btn-xs" (click)="addWizardRulePreset('FOREIGN_ATO')">+ ATO País+Valor</button>
            <button type="button" class="btn btn-xs" (click)="addWizardRulePreset('VELOCITY')">+ Rajada</button>
            <button type="button" class="btn btn-xs" (click)="addWizardRulePreset('NIGHT')">+ Madrugada</button>
            <button type="button" class="btn btn-xs" (click)="addWizardRulePreset('HIGH_VALUE')">+ Alto Valor</button>
            <button type="button" class="btn btn-primary btn-xs" (click)="addBlankRule()">+ Nova Regra</button>
          </div>
          <input
            class="input"
            style="max-width: 220px;"
            [ngModel]="ruleFilterText()"
            (ngModelChange)="ruleFilterText.set($event)"
            placeholder="Filtrar regras..."
          />
        </div>

        <!-- Master-Detail Split: scales cleanly to 30+ rules! -->
        <div class="master-detail-grid">
          <!-- Left: Compact Rule Table -->
          <div class="rule-list-pane">
            @for (r of filteredWizardRules(); track r) {
              <div
                class="compact-rule-row"
                [class.compact-rule-selected]="selectedRule() === r"
                (click)="selectRule(r)"
              >
                <div class="row" style="justify-content: space-between; gap: 6px;">
                  <div class="row" style="gap: 6px; min-width: 0;">
                    <span class="mono muted" style="font-size: 11px;">P{{ r.priority }}</span>
                    <strong class="truncate" style="font-size: 12.5px;">{{ r.name }}</strong>
                  </div>
                  <span
                    class="badge mono"
                    style="font-size: 10px;"
                    [class.badge-danger]="r.decision === 'DECLINE'"
                    [class.badge-challenger]="r.decision === 'REVIEW'"
                    [class.badge-info]="r.decision === 'CHALLENGE'"
                    [class.badge-champion]="r.decision === 'APPROVE'"
                    [class.badge-archived]="!r.decision"
                  >
                    {{ r.decision || 'SCORE' }}
                  </span>
                </div>
                <div class="row" style="justify-content: space-between; margin-top: 4px; font-size: 11px;">
                  <span class="mono muted truncate">{{ r.id }} · {{ r.mode }} · {{ r.score }} pts</span>
                  <div class="row" style="gap: 4px;" (click)="$event.stopPropagation()">
                    <button type="button" class="btn btn-xs" title="Duplicar" (click)="duplicateWizardRule(r)">
                      <span class="material-symbols-outlined" style="font-size: 13px;">content_copy</span>
                    </button>
                    <button type="button" class="btn btn-danger btn-xs" title="Excluir" (click)="removeWizardRule(r)">×</button>
                  </div>
                </div>
              </div>
            } @empty {
              <div class="muted" style="padding: 18px; text-align: center; font-size: 12.5px;">
                Adicione sua primeira regra nos botões acima.
              </div>
            }
          </div>

          <!-- Right: Focused Editor for Selected Rule -->
          <div class="card-recessed">
            @if (selectedRule(); as r) {
              <div style="display: flex; flex-direction: column; gap: 12px;">
                <div class="grid-2" style="gap: 8px;">
                  <div>
                    <label class="field-label">ID da Regra</label>
                    <input class="input mono" [(ngModel)]="r.id" />
                  </div>
                  <div>
                    <label class="field-label">Nome da Regra</label>
                    <input class="input" [(ngModel)]="r.name" />
                  </div>
                </div>

                <div class="grid-4" style="gap: 8px;">
                  <div>
                    <label class="field-label">Modo</label>
                    <select class="select mono" [(ngModel)]="r.mode">
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="SHADOW">SHADOW</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                  </div>
                  <div>
                    <label class="field-label">Prioridade</label>
                    <input class="input mono" type="number" [(ngModel)]="r.priority" />
                  </div>
                  <div>
                    <label class="field-label">Score</label>
                    <input class="input mono" type="number" [(ngModel)]="r.score" />
                  </div>
                  <div>
                    <label class="field-label">ScoreMode</label>
                    <select class="select mono" [(ngModel)]="r.scoreMode">
                      <option value="ADD">ADD</option>
                      <option value="SET">SET</option>
                      <option value="MAXIMUM">MAXIMUM</option>
                    </select>
                  </div>
                </div>

                <div class="grid-2" style="gap: 8px;">
                  <div>
                    <label class="field-label">Decisão ao Disparar</label>
                    <select class="select mono" [(ngModel)]="r.decision">
                      <option [ngValue]="null">(Apenas somar score)</option>
                      @for (d of decisions; track d.code) {
                        <option [value]="d.code">{{ d.code }} — {{ d.label }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="field-label">Reason Codes (vírgula)</label>
                    <input
                      class="input mono"
                      [ngModel]="joinCsv(r.reasonCodes)"
                      (ngModelChange)="r.reasonCodes = splitCsv($event)"
                      placeholder="HIGH_VALUE, ATO_RISK"
                    />
                  </div>
                </div>

                <div>
                  <label class="field-label">Condições (SE...)</label>
                  <ygg-condition-tree-builder
                    [node]="r.condition"
                    (nodeChange)="r.condition = $event"
                    [fieldSuggestions]="allFieldSuggestions()"
                  />
                </div>
              </div>
            } @else {
              <div class="muted" style="text-align: center; padding: 36px 12px;">
                Selecione uma regra na lista à esquerda ou clique em <strong>+ Nova Regra</strong>.
              </div>
            }
          </div>
        </div>
      }

      <!-- ========================================================= -->
      <!-- STEP 6: FINAL RULES (POST-SCORING)                        -->
      <!-- ========================================================= -->
      @if (step() === 6) {
        <div class="row" style="justify-content: space-between; margin-bottom: 12px; gap: 8px; flex-wrap: wrap;">
          <div class="row" style="gap: 6px;">
            <span class="muted" style="font-size: 13px;">
              Regras avaliadas após somar o <code class="mono">_score</code> e contar <code class="mono">_matchedRuleCount</code>.
            </span>
            <ygg-info-tip term="finalRules" />
          </div>
          <div class="row" style="gap: 6px;">
            <button type="button" class="btn btn-xs" (click)="addFinalRulePreset('CRITICAL_SCORE')">+ Bloquear Score &ge; 100</button>
            <button type="button" class="btn btn-xs" (click)="addFinalRulePreset('MULTI_SIGNAL')">+ Multi-Sinal (&ge; 2 regras)</button>
            <button type="button" class="btn btn-primary btn-xs" (click)="addBlankFinalRule()">+ Nova Final Rule</button>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 12px;">
          @for (fr of finalRules; track $index) {
            <div class="card-recessed" style="display: flex; flex-direction: column; gap: 8px;">
              <div class="row" style="gap: 6px; flex-wrap: wrap;">
                <input class="input mono" style="width: 155px;" [(ngModel)]="fr.id" placeholder="FR-SCORE" />
                <input class="input" style="flex: 1; min-width: 160px;" [(ngModel)]="fr.name" placeholder="Nome da Final Rule" />
                <input class="input mono" type="number" style="width: 75px;" [(ngModel)]="fr.priority" title="Prioridade" />
                <select class="select mono" style="width: 135px;" [(ngModel)]="fr.decision">
                  @for (d of decisions; track d.code) {
                    <option [value]="d.code">{{ d.code }}</option>
                  }
                </select>
                <label class="row" style="font-size: 12px;">
                  <input type="checkbox" [(ngModel)]="fr.enabled" />
                  <span>Ativa</span>
                </label>
                <button type="button" class="btn btn-danger btn-xs" (click)="finalRules.splice($index, 1)">×</button>
              </div>
              <ygg-condition-tree-builder
                [node]="fr.condition"
                (nodeChange)="fr.condition = $event"
                [fieldSuggestions]="finalRuleSuggestions()"
              />
            </div>
          } @empty {
            <div class="card-recessed muted" style="text-align: center; padding: 24px;">
              Nenhuma Final Rule configurada (opcional). Use os botões acima ou avance para o Go-Live.
            </div>
          }
        </div>
      }

      <!-- ========================================================= -->
      <!-- STEP 7: SUMMARY TREE, LIVE TEST & GO-LIVE                 -->
      <!-- ========================================================= -->
      @if (step() === 7) {
        <div class="grid-2" style="gap: 18px;">
          <!-- Left: Full Hierarchy Blueprint Summary -->
          <div class="card-recessed" style="display: flex; flex-direction: column; gap: 10px;">
            <strong style="font-family: var(--font-display); font-size: 15px;">Resumo da Hierarquia que será Provisionada</strong>
            <pre class="tree-summary mono">{{ hierarchySummaryText() }}</pre>

            <div class="row" style="gap: 8px; flex-wrap: wrap;">
              <button
                type="button"
                class="btn"
                [disabled]="testingSuite()"
                (click)="runPreSaveFraudTests()"
              >
                <span class="material-symbols-outlined" style="font-size: 16px;">science</span>
                {{ testingSuite() ? 'Testando 6 cenários...' : 'Testar 6 Cenários de Fraude Antes de Salvar' }}
              </button>
            </div>

            @if (preSaveResults().length > 0) {
              <table class="table">
                <thead>
                  <tr>
                    <th>Cenário</th>
                    <th>Decisão</th>
                    <th>Score</th>
                    <th>Latência</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of preSaveResults(); track row.testCase.id) {
                    <tr>
                      <td style="font-size: 12px;">{{ row.testCase.shortLabel }}</td>
                      <td>
                        <span
                          class="badge mono"
                          [class.badge-champion]="row.passed"
                          [class.badge-danger]="!row.passed"
                        >
                          {{ row.result.decision ?? 'NONE' }}
                        </span>
                      </td>
                      <td class="mono">{{ row.result.score }}</td>
                      <td class="mono muted">{{ row.result.totalDurationMicros }} µs</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>

          <!-- Right: Publish / Go-Live Controls & Ready curl -->
          <div style="display: flex; flex-direction: column; gap: 12px;">
            <div class="card-recessed" style="display: flex; flex-direction: column; gap: 10px;">
              <strong style="font-family: var(--font-display); font-size: 15px;">Publicação &amp; Go-Live</strong>

              <label class="row" style="cursor: pointer;">
                <input type="checkbox" [(ngModel)]="promoteToChampion" [disabled]="dualControlEnabled" />
                <span>
                  <strong>Promover imediatamente para CHAMPION (Produção)</strong>
                  @if (dualControlEnabled) {
                    <span class="muted" style="display: block; font-size: 11.5px;">
                      Como 4-Olhos está ativo, será salvo como Challenger e uma solicitação <code>PENDING_APPROVAL</code> será aberta.
                    </span>
                  }
                </span>
              </label>

              @if (deployError()) {
                <div class="alert-error" style="font-size: 12.5px;">{{ deployError() }}</div>
              }

              <button
                type="button"
                class="btn btn-primary"
                style="padding: 12px 16px; font-size: 14px;"
                [disabled]="deploying() || !canDeploy()"
                (click)="deployAll()"
              >
                <span class="material-symbols-outlined" style="font-size: 18px;">rocket_launch</span>
                {{ deploying() ? 'Provisionando toda a hierarquia...' : (promoteToChampion && !dualControlEnabled ? 'Salvar Tudo & Publicar CHAMPION' : 'Salvar Tudo como Challenger') }}
              </button>
            </div>

            @if (deployedRevision(); as rev) {
              <div class="alert-success" style="display: flex; flex-direction: column; gap: 10px;">
                <strong>Configuração concluída com sucesso!</strong>
                <div style="font-size: 12.5px;">
                  Mandator <code class="mono">{{ rev.mandatorId }}</code> · Modelo
                  <code class="mono">{{ rev.key }}</code> v{{ rev.version }}
                  (<span class="badge badge-champion mono">{{ rev.status }}</span>)
                </div>

                @if (generatedApiKey(); as rawKey) {
                  <div>
                    <div style="font-size: 11.5px; font-weight: 700;">API Key gerada (salve agora — exibida uma única vez):</div>
                    <div class="mono" style="margin-top: 4px; padding: 6px 8px; background: var(--bg-code); color: var(--text-code); border-radius: 6px; user-select: all; font-size: 11.5px;">
                      {{ rawKey }}
                    </div>
                  </div>
                }

                <div>
                  <div style="font-size: 11.5px; font-weight: 700; margin-bottom: 4px;">Pronto para integrar via HTTP (curl):</div>
                  <pre class="curl-box mono">{{ readyCurlSnippet(rev) }}</pre>
                </div>

                <div class="row" style="gap: 8px; flex-wrap: wrap;">
                  <button type="button" class="btn btn-primary btn-xs" (click)="openDeployedInSimulator(rev)">
                    Testar no Simulador (BPMN)
                  </button>
                  <a [routerLink]="['/models', rev.id]" class="btn btn-xs">Abrir no Estúdio do Modelo</a>
                  <a routerLink="/models" class="btn btn-xs">Catálogo de Modelos</a>
                  <a routerLink="/dashboard" class="btn btn-xs">Ver Auditoria &amp; APM</a>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Bottom Wizard Navigation Bar -->
      <div class="row wizard-footer">
        <button type="button" class="btn" [disabled]="step() === 1" (click)="prevStep()">
          ← Passo Anterior
        </button>
        <span class="muted mono" style="font-size: 12px;">
          {{ mandatorId || 'sem-mandator' }} / {{ modelKey || 'sem-modelo' }} · {{ rules.length }} regra(s) · {{ counters.length }} counter(s)
        </span>
        @if (step() < 7) {
          <button type="button" class="btn btn-primary" (click)="nextStep()">
            Avançar para {{ steps[step()].short }} →
          </button>
        } @else {
          <span class="badge badge-info mono">Etapa final</span>
        }
      </div>
    </div>
  `,
  styles: [`
    .wizard-stepper {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
      padding: 10px;
      margin-bottom: 16px;
    }
    .step-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .step-item:hover {
      border-color: var(--accent);
      color: var(--text-primary);
    }
    .step-current {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--on-accent);
    }
    .step-current:hover {
      color: var(--on-accent);
    }
    .step-done {
      border-color: var(--success);
      color: var(--text-primary);
    }
    .step-circle {
      width: 22px;
      height: 22px;
      border-radius: 9999px;
      background: rgba(128, 128, 128, 0.18);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      flex-shrink: 0;
    }
    .step-current .step-circle {
      background: rgba(255, 255, 255, 0.22);
    }
    .step-done .step-circle {
      background: var(--success-bg);
      color: var(--success);
    }
    .step-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .wizard-body {
      display: flex;
      flex-direction: column;
    }
    .wizard-footer {
      justify-content: space-between;
      margin-top: 20px;
      padding-top: 14px;
      border-top: 1px solid var(--border-subtle);
      gap: 10px;
      flex-wrap: wrap;
    }
    .field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .master-detail-grid {
      display: grid;
      grid-template-columns: minmax(270px, 4fr) minmax(0, 8fr);
      gap: 14px;
      align-items: start;
    }
    .rule-list-pane {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 520px;
      overflow-y: auto;
      padding-right: 4px;
    }
    .compact-rule-row {
      padding: 9px 10px;
      border-radius: 9px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      cursor: pointer;
      transition: border-color 0.14s ease, background 0.14s ease;
    }
    .compact-rule-row:hover {
      border-color: var(--border-strong);
    }
    .compact-rule-selected {
      border-color: var(--accent);
      background: var(--accent-soft);
    }
    .truncate {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tree-summary,
    .curl-box {
      margin: 0;
      padding: 12px;
      border-radius: 8px;
      background: var(--bg-code);
      color: var(--text-code);
      font-size: 11.5px;
      line-height: 1.5;
      overflow-x: auto;
    }
    @media (max-width: 1020px) {
      .wizard-stepper { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .master-detail-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class SetupWizardPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly listRepo = inject(ReferenceListApiRepository);
  private readonly revisionRepo = inject(ModelRevisionApiRepository);
  private readonly decisionRepo = inject(DecisionApiRepository);
  private readonly toast = inject(ToastService);

  readonly mandatorFacade = inject(MandatorFacade);
  readonly authoringFacade = inject(AuthoringFacade);
  readonly metadataFacade = inject(MetadataFacade);
  readonly securityFacade = inject(SecurityFacade);
  readonly scaleFacade = inject(ScaleFacade);

  readonly steps = WIZARD_STEPS;
  readonly step = signal<number>(1);
  readonly currentStepMeta = computed(() => this.steps[this.step() - 1]);

  // Step 1: Mandator & Security
  mandatorId = 'meu-banco-pix';
  mandatorName = 'Meu Banco PIX';
  mandatorDescription = 'Motor antifraude PIX configurado via Wizard';
  mandatorActive = true;
  dualControlEnabled = false;
  createRuntimeApiKey = true;
  apiKeyName = 'gateway-pix-runtime';
  configureWebhook = false;
  webhookName = 'Alertas Fraude Core';
  webhookUrl = 'https://webhook.site/yggdrasil-demo';
  webhookDecisionsCsv = 'DECLINE, REVIEW';
  webhookSecret = '';

  // Step 2: Reference Lists
  referenceLists: WizardListDraft[] = [];

  // Step 3: Model, Attributes & Decisions
  modelKey = 'pix.fraud';
  modelName = 'Antifraude PIX Tempo Real';
  modelDescription = 'Modelo estruturado com listas O(1), profiling em RAM, regras e final rules';
  executionStrategy = 'ALL_MATCHES';
  defaultDecision = 'APPROVE';
  decisions: DecisionDefinition[] = [
    { code: 'APPROVE', label: 'Aprovar', severity: 10, color: '#10b981' },
    { code: 'CHALLENGE', label: 'Autenticação 2FA', severity: 50, color: '#38bdf8' },
    { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#f59e0b' },
    { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#ef4444' },
  ];
  attributes: AttributeDefinition[] = [];

  // Step 4: Profiling
  counters: CounterDefinition[] = [];
  precedents: PrecedentDefinition[] = [];

  // Step 5: Standard Rules
  rules: RuleDefinition[] = [];
  readonly ruleFilterText = signal('');
  readonly selectedRule = signal<RuleDefinition | null>(null);

  // Step 6: Final Rules
  finalRules: FinalRuleDefinition[] = [];

  // Step 7: Test & Deploy
  promoteToChampion = true;
  readonly testingSuite = signal(false);
  readonly preSaveResults = signal<{ testCase: FraudTestCase; result: EvaluationResult; passed: boolean }[]>([]);
  readonly deploying = signal(false);
  readonly deployError = signal<string | null>(null);
  readonly deployedRevision = signal<ModelRevision | null>(null);
  readonly generatedApiKey = signal<string | null>(null);

  constructor() {
    this.loadAttributesPreset('PIX');
    this.addWizardRulePreset('HIGH_VALUE');
    this.addFinalRulePreset('CRITICAL_SCORE');
  }

  async ngOnInit(): Promise<void> {
    const queryMandatorId = this.route.snapshot.queryParamMap.get('mandatorId');
    const queryStep = Number(this.route.snapshot.queryParamMap.get('step') ?? '0');

    if (this.mandatorFacade.mandators().length === 0) {
      await this.mandatorFacade.loadAll();
    }

    if (queryMandatorId) {
      this.pickExistingMandator(queryMandatorId);
      if (this.mandatorId !== queryMandatorId) {
        this.mandatorId = queryMandatorId;
        this.mandatorName = queryMandatorId;
      }
      this.mandatorFacade.select(queryMandatorId);
      this.goToStep(queryStep >= 1 && queryStep <= 7 ? queryStep : 2);
    } else if (queryStep >= 1 && queryStep <= 7) {
      this.goToStep(queryStep);
    }
  }

  goToStep(target: number): void {
    this.step.set(Math.max(1, Math.min(7, target)));
  }

  prevStep(): void {
    this.goToStep(this.step() - 1);
  }

  nextStep(): void {
    this.goToStep(this.step() + 1);
  }

  pickExistingMandator(id: string): void {
    const found = this.mandatorFacade.mandators().find((m) => m.id === id);
    if (!found) return;
    this.mandatorId = found.id;
    this.mandatorName = found.name;
    this.mandatorDescription = found.description ?? '';
    this.mandatorActive = found.active;
    this.dualControlEnabled = Boolean(found.dualControlEnabled);
  }

  prefillCompletePixPreset(): void {
    this.mandatorId = 'banco-pix-wizard';
    this.mandatorName = 'Banco PIX Completo';
    this.mandatorDescription = 'Ambiente antifraude PIX completo montado pelo Wizard';
    this.mandatorActive = true;
    this.dualControlEnabled = false;
    this.createRuntimeApiKey = true;
    this.apiKeyName = 'gateway-pix-prod';

    this.referenceLists = [];
    this.addPresetList('DENYLIST');
    this.addPresetList('COUNTRIES');
    this.addPresetList('ALLOWLIST');

    this.modelKey = 'pix.fraud';
    this.modelName = 'Antifraude PIX Completo';
    this.loadAttributesPreset('PIX');

    this.counters = [];
    this.precedents = [];
    this.addPixProfilingBundle();

    this.rules = [];
    this.addWizardRulePreset('ALLOWLIST');
    this.addWizardRulePreset('DENYLIST');
    this.addWizardRulePreset('FOREIGN_ATO');
    this.addWizardRulePreset('VELOCITY');
    this.addWizardRulePreset('NIGHT');
    this.addWizardRulePreset('HIGH_VALUE');

    this.finalRules = [];
    this.addFinalRulePreset('CRITICAL_SCORE');
    this.addFinalRulePreset('MULTI_SIGNAL');

    this.toast.success(
      'Exemplo PIX preenchido!',
      'Todas as 7 etapas foram preenchidas — navegue para revisar/customizar ou vá direto ao Passo 7.'
    );
  }

  addPresetList(kind: 'DENYLIST' | 'COUNTRIES' | 'ALLOWLIST'): void {
    if (kind === 'DENYLIST') {
      this.referenceLists.push({
        name: 'blocked_pix_keys',
        description: 'Chaves PIX de contas laranja bloqueadas',
        caseInsensitive: true,
        entriesText: 'fraude@evil-bank.com\nlaranja-01@fake.br\n99988877766',
      });
    } else if (kind === 'COUNTRIES') {
      this.referenceLists.push({
        name: 'risk_countries',
        description: 'Países com alto risco de invasão de conta (ATO)',
        caseInsensitive: true,
        entriesText: 'RU\nKP\nIR\nNG\nUA',
      });
    } else {
      this.referenceLists.push({
        name: 'trusted_beneficiaries',
        description: 'Allowlist de recebedores corporativos verificados',
        caseInsensitive: true,
        entriesText: 'folha@empresa-segura.com.br\ntesouro@gov.br',
      });
    }
  }

  addEmptyList(): void {
    this.referenceLists.push({
      name: `custom_list_${this.referenceLists.length + 1}`,
      description: '',
      caseInsensitive: true,
      entriesText: '',
    });
  }

  addDecision(): void {
    this.decisions.push({
      code: `DECISION_${this.decisions.length + 1}`,
      label: 'Nova Decisão',
      severity: (this.decisions.length + 1) * 15,
      color: '#38bdf8',
    });
  }

  loadAttributesPreset(kind: 'PIX' | 'CARD'): void {
    if (kind === 'PIX') {
      this.attributes = [
        { name: 'amount', label: 'Valor PIX (BRL)', type: 'NUMBER', description: null, required: true, allowedValues: [] },
        { name: 'payer.accountId', label: 'Conta Pagador', type: 'STRING', description: null, required: true, allowedValues: [] },
        { name: 'payee.pixKey', label: 'Chave PIX Destino', type: 'STRING', description: null, required: true, allowedValues: [] },
        { name: 'device.country', label: 'País do Dispositivo', type: 'STRING', description: null, required: false, allowedValues: [] },
        { name: 'device.isNew', label: 'Dispositivo Novo', type: 'BOOLEAN', description: null, required: false, allowedValues: [] },
        { name: 'device.ip', label: 'IP de Origem', type: 'IP_ADDRESS', description: null, required: false, allowedValues: [] },
      ];
    } else {
      this.attributes = [
        { name: 'amount', label: 'Valor da Compra', type: 'NUMBER', description: null, required: true, allowedValues: [] },
        { name: 'card.id', label: 'ID do Cartão', type: 'STRING', description: null, required: true, allowedValues: [] },
        { name: 'card.bin', label: 'BIN (6 dígitos)', type: 'STRING', description: null, required: false, allowedValues: [] },
        { name: 'merchant.id', label: 'Estabelecimento', type: 'STRING', description: null, required: true, allowedValues: [] },
        { name: 'merchant.country', label: 'País do Lojista', type: 'STRING', description: null, required: false, allowedValues: [] },
        { name: 'device.location', label: 'Coordenada GPS', type: 'GEOLOCATION', description: null, required: false, allowedValues: [] },
      ];
    }
  }

  addAttribute(): void {
    this.attributes.push({
      name: `campo_${this.attributes.length + 1}`,
      label: `Campo ${this.attributes.length + 1}`,
      type: 'STRING',
      description: null,
      required: false,
      allowedValues: [],
    });
  }

  counterAggregations(): string[] {
    return this.metadataFacade.metadata()?.counterAggregations ?? [
      'COUNT', 'SUM', 'AVERAGE', 'MINIMUM', 'MAXIMUM', 'MEDIAN',
      'STANDARD_DEVIATION', 'PERCENTILE_95', 'DISTINCT_COUNT', 'FIRST', 'LAST',
    ];
  }

  precedentOperations(): string[] {
    return this.metadataFacade.metadata()?.precedentOperations ?? [
      'PREVIOUS_VALUE', 'SECONDS_SINCE_PREVIOUS', 'CHANGED_FROM_PREVIOUS',
      'GEO_DISTANCE_KILOMETERS', 'GEO_SPEED_KILOMETERS_PER_HOUR',
    ];
  }

  addPixProfilingBundle(): void {
    this.counters.push(
      {
        name: 'pix_count_10m',
        description: 'Quantidade de PIX da conta em 10 min',
        indexFields: ['payer.accountId'],
        valueField: null,
        aggregation: 'COUNT',
        windowSeconds: 600,
        includeCurrentEvent: true,
        filter: null,
      },
      {
        name: 'pix_sum_24h',
        description: 'Soma de valores PIX da conta em 24h',
        indexFields: ['payer.accountId'],
        valueField: 'amount',
        aggregation: 'SUM',
        windowSeconds: 86400,
        includeCurrentEvent: true,
        filter: null,
      },
      {
        name: 'distinct_payees_1h',
        description: 'Chaves destino distintas em 1h',
        indexFields: ['payer.accountId'],
        valueField: 'payee.pixKey',
        aggregation: 'DISTINCT_COUNT',
        windowSeconds: 3600,
        includeCurrentEvent: true,
        filter: null,
      }
    );
    this.precedents.push(
      {
        name: 'seconds_since_last_pix',
        description: 'Segundos desde o último PIX',
        indexFields: ['payer.accountId'],
        targetField: null,
        operation: 'SECONDS_SINCE_PREVIOUS',
        maxLookbackSeconds: 3600,
        filter: null,
      },
      {
        name: 'country_changed',
        description: 'Mudança súbita de país',
        indexFields: ['payer.accountId'],
        targetField: 'device.country',
        operation: 'CHANGED_FROM_PREVIOUS',
        maxLookbackSeconds: 86400,
        filter: null,
      }
    );
  }

  addCounter(): void {
    this.counters.push({
      name: `counter_${this.counters.length + 1}`,
      description: null,
      indexFields: ['payer.accountId'],
      valueField: 'amount',
      aggregation: 'COUNT',
      windowSeconds: 600,
      includeCurrentEvent: true,
      filter: null,
    });
  }

  addPrecedent(): void {
    this.precedents.push({
      name: `precedent_${this.precedents.length + 1}`,
      description: null,
      indexFields: ['payer.accountId'],
      targetField: 'device.country',
      operation: 'CHANGED_FROM_PREVIOUS',
      maxLookbackSeconds: 86400,
      filter: null,
    });
  }

  createGroup(): ConditionNode {
    return createDefaultConditionGroup('AND');
  }

  allFieldSuggestions(): string[] {
    return Array.from(
      new Set([
        ...this.attributes.map((a) => a.name),
        ...this.counters.map((c) => c.name),
        ...this.precedents.map((p) => p.name),
        '_timestamp',
        '_eventId',
      ])
    );
  }

  finalRuleSuggestions(): string[] {
    return ['_score', '_matchedRuleCount', '_decision', '_reasonCodes', ...this.allFieldSuggestions()];
  }

  filteredWizardRules(): RuleDefinition[] {
    const q = this.ruleFilterText().trim().toLowerCase();
    if (!q) return this.rules;
    return this.rules.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.decision ?? '').toLowerCase().includes(q)
    );
  }

  selectRule(rule: RuleDefinition): void {
    this.selectedRule.set(rule);
  }

  addBlankRule(): void {
    const n = this.rules.length + 1;
    const rule: RuleDefinition = {
      id: `R-REGRA-${n}`,
      name: `Nova Regra ${n}`,
      description: null,
      priority: 80,
      mode: 'ACTIVE',
      validFrom: null,
      validUntil: null,
      condition: createDefaultConditionGroup('AND'),
      score: 40,
      scoreMode: 'ADD',
      decision: 'REVIEW',
      reasonCodes: [`RULE_${n}`],
      output: {},
    };
    this.rules.push(rule);
    this.selectedRule.set(rule);
  }

  addWizardRulePreset(kind: 'ALLOWLIST' | 'DENYLIST' | 'FOREIGN_ATO' | 'VELOCITY' | 'NIGHT' | 'HIGH_VALUE'): void {
    let rule: RuleDefinition;
    if (kind === 'ALLOWLIST') {
      rule = {
        id: 'R-ALLOWLIST-TRUSTED',
        name: 'Recebedor Corporativo Confiável',
        description: null,
        priority: 200,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('payee.pixKey', 'IN_LIST', 'trusted_beneficiaries'),
        score: 0,
        scoreMode: 'SET',
        decision: 'APPROVE',
        reasonCodes: ['TRUSTED_BENEFICIARY'],
        output: {},
      };
    } else if (kind === 'DENYLIST') {
      rule = {
        id: 'R-BLACKLIST-KEY',
        name: 'Chave PIX em Lista Restritiva (Laranja)',
        description: null,
        priority: 150,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('payee.pixKey', 'IN_LIST', 'blocked_pix_keys'),
        score: 100,
        scoreMode: 'ADD',
        decision: 'DECLINE',
        reasonCodes: ['BLACKLISTED_PIX_KEY'],
        output: {},
      };
    } else if (kind === 'FOREIGN_ATO') {
      rule = {
        id: 'R-ATO-FOREIGN-HIGH',
        name: 'ATO Internacional (País de Risco + Valor)',
        description: null,
        priority: 130,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: {
          type: 'GROUP',
          operator: 'AND',
          children: [
            createDefaultConditionLeaf('device.country', 'IN_LIST', 'risk_countries'),
            createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 2000),
          ],
        },
        score: 95,
        scoreMode: 'ADD',
        decision: 'DECLINE',
        reasonCodes: ['ATO_RISK_COUNTRY'],
        output: {},
      };
    } else if (kind === 'VELOCITY') {
      rule = {
        id: 'R-SMURFING-VELOCITY',
        name: 'Rajada / Pulverização (3+ PIX em 10m)',
        description: null,
        priority: 110,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('pix_count_10m', 'GREATER_THAN_OR_EQUALS', 3),
        score: 60,
        scoreMode: 'ADD',
        decision: 'CHALLENGE',
        reasonCodes: ['SMURFING_BURST'],
        output: {},
      };
    } else if (kind === 'NIGHT') {
      rule = {
        id: 'R-NIGHT-HIGH-VALUE',
        name: 'PIX Alto Valor na Madrugada (00:00–05:59)',
        description: null,
        priority: 95,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: {
          type: 'GROUP',
          operator: 'AND',
          children: [
            createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 1500),
            createDefaultConditionLeaf('_timestamp', 'TIME_OF_DAY_BETWEEN', ['00:00', '05:59']),
          ],
        },
        score: 45,
        scoreMode: 'ADD',
        decision: 'CHALLENGE',
        reasonCodes: ['NIGHT_HIGH_VALUE'],
        output: {},
      };
    } else {
      rule = {
        id: 'R-HIGH-VALUE',
        name: 'PIX Acima de R$ 5.000',
        description: null,
        priority: 80,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 5000),
        score: 55,
        scoreMode: 'ADD',
        decision: 'REVIEW',
        reasonCodes: ['HIGH_VALUE_PIX'],
        output: {},
      };
    }
    this.rules.push(rule);
    this.selectedRule.set(rule);
  }

  duplicateWizardRule(source: RuleDefinition): void {
    const clone = JSON.parse(JSON.stringify(source)) as RuleDefinition;
    clone.id = `${source.id}-${this.rules.length + 1}`;
    clone.name = `${source.name} (Cópia)`;
    this.rules.push(clone);
    this.selectedRule.set(clone);
  }

  removeWizardRule(target: RuleDefinition): void {
    const idx = this.rules.indexOf(target);
    if (idx >= 0) {
      this.rules.splice(idx, 1);
      if (this.selectedRule() === target) {
        this.selectedRule.set(this.rules[0] ?? null);
      }
    }
  }

  addFinalRulePreset(kind: 'CRITICAL_SCORE' | 'MULTI_SIGNAL'): void {
    if (kind === 'CRITICAL_SCORE') {
      this.finalRules.push({
        id: 'FR-CRITICAL-SCORE',
        name: 'Bloqueio por Score Crítico (>= 100)',
        description: null,
        priority: 100,
        enabled: true,
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('_score', 'GREATER_THAN_OR_EQUALS', 100),
        decision: 'DECLINE',
        reasonCodes: ['SCORE_THRESHOLD_EXCEEDED'],
        output: {},
      });
    } else {
      this.finalRules.push({
        id: 'FR-MULTI-SIGNAL',
        name: 'Escalonamento Multi-Sinal (>= 2 regras & score >= 70)',
        description: null,
        priority: 80,
        enabled: true,
        validFrom: null,
        validUntil: null,
        condition: {
          type: 'GROUP',
          operator: 'AND',
          children: [
            createDefaultConditionLeaf('_matchedRuleCount', 'GREATER_THAN_OR_EQUALS', 2),
            createDefaultConditionLeaf('_score', 'GREATER_THAN_OR_EQUALS', 70),
          ],
        },
        decision: 'REVIEW',
        reasonCodes: ['MULTI_SIGNAL_RISK'],
        output: {},
      });
    }
  }

  addBlankFinalRule(): void {
    this.finalRules.push({
      id: `FR-FINAL-${this.finalRules.length + 1}`,
      name: `Final Rule ${this.finalRules.length + 1}`,
      description: null,
      priority: 90,
      enabled: true,
      validFrom: null,
      validUntil: null,
      condition: createDefaultConditionLeaf('_score', 'GREATER_THAN_OR_EQUALS', 80),
      decision: 'DECLINE',
      reasonCodes: [],
      output: {},
    });
  }

  hierarchySummaryText(): string {
    const lines = [
      `Mandator: ${this.mandatorId || '(não informado)'} (${this.mandatorName || '-'})`,
      `├── Segurança: 4-Olhos=${this.dualControlEnabled ? 'ATIVO' : 'OFF'} · API Key=${this.createRuntimeApiKey ? this.apiKeyName : 'não'} · Webhook=${this.configureWebhook ? this.webhookName : 'não'}`,
      `├── Masterdata: ${this.referenceLists.length} Lista(s) O(1) ${this.referenceLists.length ? '[' + this.referenceLists.map((l) => l.name).join(', ') + ']' : ''}`,
      `└── Modelo: ${this.modelKey || '(não informado)'} (${this.executionStrategy} · default=${this.defaultDecision})`,
      `    ├── Attributes: ${this.attributes.length} campo(s)`,
      `    ├── Profiling: ${this.counters.length} Counter(s) · ${this.precedents.length} Precedent(s)`,
      `    ├── Regras Padrão: ${this.rules.length} regra(s)`,
      `    ├── Final Rules: ${this.finalRules.length} regra(s)`,
      `    └── Decisions: ${this.decisions.map((d) => `${d.code}(${d.severity})`).join(', ')}`,
    ];
    return lines.join('\n');
  }

  buildModelRevisionDraft(): ModelRevision {
    return {
      id: '',
      mandatorId: this.mandatorId.trim() || 'sandbox',
      key: this.modelKey.trim() || 'wizard.model',
      name: this.modelName.trim() || 'Modelo Wizard',
      description: this.modelDescription.trim() || null,
      version: 1,
      status: 'CHALLENGER',
      executionStrategy: this.executionStrategy,
      attributes: this.attributes,
      decisions: this.decisions,
      defaultDecision: this.defaultDecision || this.decisions[0]?.code || 'APPROVE',
      counters: this.counters,
      precedents: this.precedents,
      rules: this.rules,
      finalRules: this.finalRules,
      defaultOutput: {},
    };
  }

  async runPreSaveFraudTests(): Promise<void> {
    this.deployError.set(null);
    this.testingSuite.set(true);
    const rows: { testCase: FraudTestCase; result: EvaluationResult; passed: boolean }[] = [];
    try {
      const draft = this.buildModelRevisionDraft();
      for (const tc of FRAUD_TEST_CASES) {
        const res = await firstValueFrom(
          this.decisionRepo.evaluateInlineSandbox(draft, {
            eventId: `wizard-${tc.id}-${Date.now()}`,
            timestamp: tc.timestampIso ?? new Date().toISOString(),
            facts: tc.facts,
            actualLabel: tc.actualLabel,
          })
        );
        const passed = res.decision !== null && tc.expectedDecisions.includes(res.decision);
        rows.push({ testCase: tc, result: res, passed });
      }
      this.preSaveResults.set(rows);
    } catch (err: any) {
      this.deployError.set(err?.error?.detail ?? 'Erro ao testar modelo no Sandbox. Verifique as regras configuradas.');
    } finally {
      this.testingSuite.set(false);
    }
  }

  canDeploy(): boolean {
    return Boolean(this.mandatorId.trim() && this.mandatorName.trim() && this.modelKey.trim() && this.modelName.trim());
  }

  async deployAll(): Promise<void> {
    if (!this.canDeploy()) return;
    this.deployError.set(null);
    this.deployedRevision.set(null);
    this.generatedApiKey.set(null);
    this.deploying.set(true);

    const mId = this.mandatorId.trim();
    try {
      // 1. Mandator
      await this.mandatorFacade.save({
        id: mId,
        name: this.mandatorName.trim(),
        description: this.mandatorDescription.trim() || null,
        active: this.mandatorActive,
        dualControlEnabled: this.dualControlEnabled,
      });

      // 2. Reference Lists
      for (const lst of this.referenceLists) {
        if (!lst.name.trim()) continue;
        const entries = lst.entriesText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        await firstValueFrom(
          this.listRepo.upsert(mId, {
            name: lst.name.trim(),
            description: lst.description.trim() || null,
            mandatorId: mId,
            caseInsensitive: lst.caseInsensitive,
            entries,
          })
        );
      }

      // 3. Optional Runtime API Key
      if (this.createRuntimeApiKey && this.apiKeyName.trim()) {
        await this.securityFacade.createApiKey(mId, this.apiKeyName.trim());
        const createdKey = this.securityFacade.lastCreatedKey();
        if (createdKey) {
          this.generatedApiKey.set(createdKey.rawApiKey);
        }
      }

      // 4. Optional Webhook Outbox
      if (this.configureWebhook && this.webhookName.trim() && this.webhookUrl.trim()) {
        await this.scaleFacade.createWebhook(mId, {
          name: this.webhookName.trim(),
          targetUrl: this.webhookUrl.trim(),
          signingSecret: this.webhookSecret.trim() || null,
          decisions: this.splitCsv(this.webhookDecisionsCsv),
          enabled: true,
        });
      }

      // 5. Create ModelRevision Challenger
      const created = await firstValueFrom(
        this.revisionRepo.createChallenger(mId, this.buildModelRevisionDraft())
      );

      let finalRev = created;
      if (this.dualControlEnabled) {
        await firstValueFrom(
          this.revisionRepo.requestPromotion(mId, created.id, 'Criado via Wizard Completo — aguardando 2º aprovador')
        );
        finalRev = { ...created, status: 'PENDING_APPROVAL' };
      } else if (this.promoteToChampion) {
        const promo = await firstValueFrom(this.revisionRepo.promote(mId, created.id));
        finalRev = promo.newChampion;
      }

      this.mandatorFacade.select(mId);
      await this.authoringFacade.loadRevisions(mId);
      this.deployedRevision.set(finalRev);
      this.toast.success(
        'Wizard concluído com sucesso!',
        `${finalRev.key} v${finalRev.version} [${finalRev.status}] em ${mId}.`
      );
    } catch (err: any) {
      this.deployError.set(err?.error?.detail ?? 'Erro ao salvar configuração completa do Wizard.');
    } finally {
      this.deploying.set(false);
    }
  }

  readyCurlSnippet(rev: ModelRevision): string {
    const keyHeader = this.generatedApiKey()
      ? ` \\\n  -H "X-API-Key: ${this.generatedApiKey()}"`
      : '';
    return `curl -X POST http://localhost:8080/api/v1/mandators/${rev.mandatorId}/evaluate/${rev.key} \\\n  -H "Content-Type: application/json"${keyHeader} \\\n  -d '{"eventId":"tx-001","facts":{"amount":8900,"payer":{"accountId":"acc-1"},"payee":{"pixKey":"fraude@evil-bank.com"},"device":{"country":"RU"}}}'`;
  }

  openDeployedInSimulator(rev: ModelRevision): void {
    void this.router.navigate(['/playground'], {
      queryParams: { revisionId: rev.id, mode: 'PLAYGROUND' },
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
