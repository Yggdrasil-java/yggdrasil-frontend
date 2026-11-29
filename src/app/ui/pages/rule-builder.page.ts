import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthoringFacade } from '../../application/authoring.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { MetadataFacade } from '../../application/metadata.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { ToastService } from '../../application/toast.service';
import { ModelRevisionApiRepository } from '../../infrastructure/model-revision-api.repository';
import { DecisionApiRepository } from '../../infrastructure/decision-api.repository';
import {
  ConditionGroup,
  ConditionNode,
  createDefaultConditionGroup,
  createDefaultConditionLeaf,
} from '../../domain/condition.models';
import { EvaluationResult } from '../../domain/evaluation.models';
import {
  ModelRevision,
  RuleDefinition,
  RuleMode,
  createStarterRevisionDraft,
} from '../../domain/revision.models';
import { ConditionTreeBuilderComponent } from '../components/condition-tree-builder.component';
import { ConditionTraceTreeComponent } from '../components/condition-trace-tree.component';
import { InfoTipComponent } from '../components/info-tip.component';

type DestinationMode = 'EXISTING_CHALLENGER' | 'NEW_MODEL';

const DEFAULT_DECISIONS = [
  { code: 'APPROVE', label: 'Aprovar', severity: 10, color: '#10b981' },
  { code: 'CHALLENGE', label: 'Desafio 2FA', severity: 50, color: '#38bdf8' },
  { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#f59e0b' },
  { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#ef4444' },
];

@Component({
  selector: 'ygg-rule-builder-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ConditionTreeBuilderComponent,
    ConditionTraceTreeComponent,
    InfoTipComponent,
  ],
  template: `
    <!-- Page Header + 1-Click Templates -->
    <div class="row" style="margin-bottom: 16px; align-items: flex-end; gap: 12px; flex-wrap: wrap;">
      <div>
        <div class="row" style="gap: 8px;">
          <h1 style="margin: 0; font-size: 24px;">Criador de Regras</h1>
          <ygg-info-tip term="decisionTree" />
        </div>
        <p class="muted" style="margin: 4px 0 0;">
          Monte condições visualmente com os 47 operadores do motor, teste ao vivo contra um JSON e salve direto em um Challenger.
        </p>
      </div>
      <span class="spacer"></span>
      <div class="row" style="gap: 6px; flex-wrap: wrap;">
        <span class="muted" style="font-size: 12px; font-weight: 600;">Modelos rápidos:</span>
        <button type="button" class="tpl-pill" (click)="applyTemplate('PIX_HIGH_VALUE')">PIX Alto Valor</button>
        <button type="button" class="tpl-pill" (click)="applyTemplate('FOREIGN_BLOCK')">Valor + País Estrangeiro</button>
        <button type="button" class="tpl-pill" (click)="applyTemplate('BLACKLIST_KEY')">Chave em Lista</button>
        <button type="button" class="tpl-pill" (click)="applyTemplate('NIGHT_HIGH_RISK')">Madrugada + Valor</button>
      </div>
    </div>

    <div class="builder-grid">
      <!-- LEFT COLUMN (7 cols): Guided 4-Step Visual Rule Authoring -->
      <section style="display: flex; flex-direction: column; gap: 16px;">
        <!-- STEP 1: Destination -->
        <div class="card">
          <div class="step-head">
            <span class="step-num">1</span>
            <strong>Destino da Regra</strong>
            <ygg-info-tip term="championChallenger" />
          </div>

          @if (!mandatorFacade.selectedMandatorId()) {
            <div class="empty-box">
              <div style="font-weight: 600; font-size: 13px; margin-bottom: 4px;">
                Nenhum Mandator selecionado (você já pode montar e testar a regra ao lado!)
              </div>
              <div class="muted" style="font-size: 12px; margin-bottom: 10px;">
                Para salvar a regra no banco, selecione ou crie um Mandator — ou provisione o cenário PIX completo em 1 clique.
              </div>
              <div class="row" style="gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="btn btn-primary btn-xs"
                  [disabled]="onboardingFacade.loading()"
                  (click)="provisionDemo()"
                >
                  {{ onboardingFacade.loading() ? 'Provisionando...' : 'Provisionar Cenário PIX (1 Clique)' }}
                </button>
                <a routerLink="/mandators" class="btn btn-xs">Criar Mandator</a>
              </div>
            </div>
          } @else {
            <div class="row" style="gap: 8px; margin-bottom: 12px; flex-wrap: wrap;">
              <label class="dest-radio" [class.dest-radio-active]="destinationMode === 'EXISTING_CHALLENGER'">
                <input type="radio" name="destMode" value="EXISTING_CHALLENGER" [(ngModel)]="destinationMode" />
                <span>Adicionar a um Challenger existente</span>
              </label>
              <label class="dest-radio" [class.dest-radio-active]="destinationMode === 'NEW_MODEL'">
                <input type="radio" name="destMode" value="NEW_MODEL" [(ngModel)]="destinationMode" />
                <span>Criar novo Modelo (Challenger v1)</span>
              </label>
            </div>

            @if (destinationMode === 'EXISTING_CHALLENGER') {
              @if (editableChallengers().length > 0) {
                <div>
                  <label class="field-label">Challenger de destino (Mandator: {{ mandatorFacade.selectedMandatorId() }})</label>
                  <select class="select" [(ngModel)]="targetRevisionId">
                    @for (rev of editableChallengers(); track rev.id) {
                      <option [value]="rev.id">{{ rev.key }} v{{ rev.version }} — {{ rev.name }} ({{ rev.rules.length }} regra(s))</option>
                    }
                  </select>
                </div>
              } @else {
                <div class="empty-box">
                  <div style="font-size: 12.5px; margin-bottom: 8px;">
                    Não há nenhum <strong>Challenger editável</strong> neste Mandator ainda
                    (Champions em produção são imutáveis).
                  </div>
                  <div class="row" style="gap: 8px; flex-wrap: wrap;">
                    @if (firstChampion(); as champ) {
                      <button
                        type="button"
                        class="btn btn-primary btn-xs"
                        [disabled]="cloning()"
                        (click)="cloneChampionToChallenger(champ)"
                      >
                        {{ cloning() ? 'Clonando...' : 'Clonar ' + champ.key + ' v' + champ.version + ' p/ Challenger' }}
                      </button>
                    }
                    <button type="button" class="btn btn-xs" (click)="destinationMode = 'NEW_MODEL'">
                      Criar novo Modelo v1
                    </button>
                  </div>
                </div>
              }
            } @else {
              <div class="grid-2" style="gap: 10px;">
                <div>
                  <label class="field-label">Chave do Modelo (slug)</label>
                  <input class="input mono" [(ngModel)]="newModelKey" placeholder="ex.: pix.fraud" />
                </div>
                <div>
                  <label class="field-label">Nome do Modelo</label>
                  <input class="input" [(ngModel)]="newModelName" placeholder="ex.: Antifraude PIX" />
                </div>
              </div>
            }
          }
        </div>

        <!-- STEP 2: Rule Identity -->
        <div class="card">
          <div class="step-head">
            <span class="step-num">2</span>
            <strong>Identidade &amp; Execução</strong>
          </div>

          <div class="grid-2" style="gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="field-label">Nome da Regra *</label>
              <input
                class="input"
                [(ngModel)]="ruleName"
                (ngModelChange)="onRuleNameChange()"
                placeholder="ex.: Bloquear PIX elevado fora do Brasil"
              />
            </div>
            <div>
              <label class="field-label">ID da Regra (único no modelo) *</label>
              <input
                class="input mono"
                [(ngModel)]="ruleId"
                (ngModelChange)="idManuallyEdited = true"
                placeholder="ex.: R-PIX-ALTO-VALOR"
              />
            </div>
          </div>

          <div class="grid-3" style="gap: 10px;">
            <div>
              <label class="field-label">Prioridade (maior roda antes)</label>
              <input class="input mono" type="number" [(ngModel)]="priority" />
            </div>
            <div>
              <label class="field-label">Modo de Execução</label>
              <select class="select" [(ngModel)]="ruleMode">
                <option value="ACTIVE">ACTIVE (Ativa)</option>
                <option value="SHADOW">SHADOW (Observação sem impactar)</option>
                <option value="DISABLED">DISABLED (Desativada)</option>
              </select>
            </div>
            <div>
              <label class="field-label">Descrição (opcional)</label>
              <input class="input" [(ngModel)]="ruleDescription" placeholder="Motivo de negócio da regra" />
            </div>
          </div>
        </div>

        <!-- STEP 3: Visual Conditions Builder -->
        <div class="card">
          <div class="step-head">
            <span class="step-num">3</span>
            <strong>Condições da Regra (SE...)</strong>
            <span class="spacer"></span>
            <span class="muted mono" style="font-size: 11.5px;">47 operadores disponíveis</span>
          </div>

          <ygg-condition-tree-builder
            [node]="conditionRoot"
            (nodeChange)="onConditionRootChange($event)"
            [removable]="false"
            [fieldSuggestions]="fieldSuggestions()"
          />
        </div>

        <!-- STEP 4: Action, Decision & Score -->
        <div class="card">
          <div class="step-head">
            <span class="step-num">4</span>
            <strong>Ação &amp; Pontuação (ENTÃO...)</strong>
          </div>

          <div class="grid-3" style="gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="field-label">Decisão ao Disparar</label>
              <select class="select mono" [(ngModel)]="decision">
                @for (d of availableDecisions(); track d.code) {
                  <option [value]="d.code">{{ d.code }} — {{ d.label }}</option>
                }
              </select>
            </div>
            <div>
              <label class="field-label">Score</label>
              <input class="input mono" type="number" [(ngModel)]="score" />
            </div>
            <div>
              <label class="field-label">Modo do Score</label>
              <select class="select mono" [(ngModel)]="scoreMode">
                <option value="ADD">ADD (Somar)</option>
                <option value="SET">SET (Substituir)</option>
                <option value="MAXIMUM">MAXIMUM (Maior valor)</option>
              </select>
            </div>
          </div>

          <div>
            <label class="field-label">Reason Codes (códigos de motivo separados por vírgula)</label>
            <input
              class="input mono"
              [(ngModel)]="reasonCodesCsv"
              placeholder="ex.: HIGH_VALUE_PIX, FOREIGN_DEVICE"
            />
          </div>

          <!-- Optional Advanced: Effective Window & Custom Output JSON -->
          <div style="margin-top: 12px;">
            <button type="button" class="btn btn-xs" (click)="showAdvanced.set(!showAdvanced())">
              {{ showAdvanced() ? '▾ Ocultar opções avançadas (Vigência & Output JSON)' : '▸ Opções avançadas (Vigência & Output JSON)' }}
            </button>

            @if (showAdvanced()) {
              <div class="card-recessed" style="margin-top: 10px; display: flex; flex-direction: column; gap: 10px;">
                <div class="grid-2" style="gap: 10px;">
                  <div>
                    <label class="field-label">Válida a partir de (ISO-8601 opcional)</label>
                    <input class="input mono" [(ngModel)]="validFrom" placeholder="2026-12-01T00:00:00Z" />
                  </div>
                  <div>
                    <label class="field-label">Válida até (ISO-8601 opcional)</label>
                    <input class="input mono" [(ngModel)]="validUntil" placeholder="2026-12-31T23:59:59Z" />
                  </div>
                </div>
                <div>
                  <label class="field-label">Output Customizado (JSON opcional retornado quando disparar)</label>
                  <textarea
                    class="textarea mono"
                    rows="3"
                    [(ngModel)]="outputJson"
                    placeholder='{"action": "BLOCK_AND_LOCK_SESSION", "notify": true}'
                    spellcheck="false"
                    style="font-size: 12px;"
                  ></textarea>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Session Created Rules Counter (for rapid multi-rule authoring) -->
        @if (sessionCreatedRuleIds().length > 0) {
          <div class="card-recessed" style="padding: 10px 14px;">
            <div class="row" style="gap: 8px; flex-wrap: wrap;">
              <span class="badge badge-champion mono">{{ sessionCreatedRuleIds().length }} regra(s) criada(s) nesta sessão</span>
              @for (rid of sessionCreatedRuleIds(); track rid) {
                <span class="badge badge-info mono">{{ rid }}</span>
              }
            </div>
          </div>
        }

        <!-- Save Action Bar -->
        @if (saveError()) {
          <div class="alert-error" style="font-size: 12.5px;">{{ saveError() }}</div>
        }
        @if (savedRevision(); as saved) {
          <div class="alert-success">
            <div class="row" style="justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <div>
                <strong>Salva com sucesso em {{ saved.key }} v{{ saved.version }} ({{ saved.rules.length }} regra(s) no modelo)!</strong>
              </div>
              <div class="row" style="gap: 6px;">
                <button type="button" class="btn btn-xs" (click)="openInSimulator(saved)">
                  Testar no Simulador
                </button>
                <a routerLink="/revisions" class="btn btn-primary btn-xs">
                  Abrir em Modelos &amp; Editor
                </a>
              </div>
            </div>
          </div>
        }

        <div class="row" style="justify-content: flex-end; gap: 10px; flex-wrap: wrap;">
          <a routerLink="/revisions" class="btn">Voltar para Modelos</a>
          <button
            type="button"
            class="btn"
            [disabled]="saving() || !canSave()"
            (click)="saveRule(true)"
            title="Salva esta regra e limpa o formulário mantendo o mesmo Challenger para criar várias regras em sequência"
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">add_circle</span>
            {{ saving() ? 'Salvando...' : 'Salvar & Criar Outra' }}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="saving() || !canSave()"
            (click)="saveRule(false)"
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">save</span>
            {{ saving() ? 'Salvando regra...' : (destinationMode === 'NEW_MODEL' ? 'Criar Modelo com esta Regra' : 'Adicionar Regra ao Challenger') }}
          </button>
        </div>
      </section>

      <!-- RIGHT COLUMN (5 cols): Human Summary + Instant Live Sandbox Test + JSON -->
      <aside style="display: flex; flex-direction: column; gap: 16px;">
        <!-- Natural-Language Live Preview -->
        <div class="card">
          <div class="row" style="justify-content: space-between; margin-bottom: 8px;">
            <span class="muted" style="font-size: 11.5px; font-weight: 700; letter-spacing: 0.04em;">
              RESUMO DA REGRA
            </span>
            <span class="badge mono" [class.badge-champion]="ruleMode === 'ACTIVE'" [class.badge-challenger]="ruleMode === 'SHADOW'" [class.badge-archived]="ruleMode === 'DISABLED'">
              {{ ruleMode }} · P{{ priority }}
            </span>
          </div>

          <div class="summary-box">
            <div><strong style="color: var(--accent);">SE</strong> {{ humanConditionSummary(conditionRoot) }}</div>
            <div style="margin-top: 6px;">
              <strong style="color: var(--accent);">ENTÃO</strong> decisão
              <span class="badge mono" [ngClass]="decisionBadgeClass(decision)" style="margin: 0 4px;">{{ decision }}</span>
              <span class="mono">({{ scoreMode }} {{ score }})</span>
            </div>
          </div>
        </div>

        <!-- Instant Live Test Against JSON (Before Saving!) -->
        <div class="card" style="display: flex; flex-direction: column; gap: 12px;">
          <div class="row" style="justify-content: space-between;">
            <div class="row" style="gap: 6px;">
              <strong style="font-family: var(--font-display); font-size: 15px;">Testar Regra Antes de Salvar</strong>
              <ygg-info-tip term="inlineSandbox" align="right" />
            </div>
            <span class="badge badge-champion">Ao vivo</span>
          </div>

          <div class="row" style="gap: 6px; flex-wrap: wrap;">
            <button type="button" class="preset-pill preset-danger" (click)="loadTestSample('MATCH')">
              Cenário Alto Risco
            </button>
            <button type="button" class="preset-pill preset-ok" (click)="loadTestSample('NORMAL')">
              Cenário Normal
            </button>
          </div>

          <div>
            <label class="field-label">Evento de Teste (JSON)</label>
            <textarea
              class="textarea mono"
              rows="8"
              [(ngModel)]="testEventJson"
              spellcheck="false"
              style="font-size: 12px;"
            ></textarea>
          </div>

          @if (testError()) {
            <div class="alert-error" style="font-size: 12px;">{{ testError() }}</div>
          }

          <button
            type="button"
            class="btn btn-primary"
            [disabled]="testing()"
            (click)="runLiveTest()"
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">play_arrow</span>
            {{ testing() ? 'Avaliando no motor...' : 'Testar Regra Agora' }}
          </button>

          @if (testResult(); as res) {
            <div class="test-outcome" [class.test-outcome-hit]="res.matchedRules.length > 0">
              <div class="row" style="justify-content: space-between; margin-bottom: 6px;">
                <span
                  class="badge mono"
                  [class.badge-champion]="res.matchedRules.length > 0"
                  [class.badge-archived]="res.matchedRules.length === 0"
                >
                  {{ res.matchedRules.length > 0 ? 'REGRA DISPAROU' : 'NÃO DISPAROU' }}
                </span>
                <span class="mono muted" style="font-size: 11.5px;">
                  Decisão: <strong>{{ res.decision }}</strong> · {{ res.totalDurationMicros }} µs
                </span>
              </div>
              @if (res.ruleTraces.length > 0 && res.ruleTraces[0].conditionTrace) {
                <ygg-condition-trace-tree [trace]="res.ruleTraces[0].conditionTrace" />
              }
            </div>
          }
        </div>

        <!-- Generated Rule JSON Preview -->
        <div class="card">
          <div class="row" style="justify-content: space-between; margin-bottom: 8px;">
            <strong style="font-size: 13.5px;">JSON da Regra Gerado</strong>
            <button type="button" class="btn btn-xs" (click)="copyRuleJson()">
              {{ copied() ? 'Copiado!' : 'Copiar JSON' }}
            </button>
          </div>
          <pre class="json-preview mono">{{ ruleJsonPreview() }}</pre>
        </div>
      </aside>
    </div>
  `,
  styles: [`
    .builder-grid {
      display: grid;
      grid-template-columns: minmax(0, 7fr) minmax(330px, 5fr);
      gap: 18px;
      align-items: start;
    }
    .step-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
      font-size: 15px;
      font-family: var(--font-display);
    }
    .step-num {
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .dest-radio {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface-low);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
    }
    .dest-radio-active {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--text-primary);
      font-weight: 600;
    }
    .empty-box {
      padding: 12px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px dashed var(--border-strong);
    }
    .tpl-pill {
      padding: 5px 11px;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .tpl-pill:hover {
      border-color: var(--accent);
      color: var(--accent);
    }
    .summary-box {
      padding: 12px 14px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 13px;
      line-height: 1.55;
    }
    .preset-pill {
      padding: 4px 10px;
      border-radius: 9999px;
      border: none;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .preset-danger { background: var(--danger-bg); color: var(--on-danger-bg); }
    .preset-ok { background: var(--success-bg); color: var(--on-success-bg); }
    .test-outcome {
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .test-outcome-hit {
      border-color: var(--accent);
    }
    .json-preview {
      margin: 0;
      padding: 12px;
      border-radius: var(--radius-sm);
      background: var(--bg-code);
      color: var(--text-code);
      font-size: 11.5px;
      line-height: 1.45;
      max-height: 260px;
      overflow: auto;
    }
    @media (max-width: 1120px) {
      .builder-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class RuleBuilderPage {
  private readonly router = inject(Router);
  private readonly revisionRepo = inject(ModelRevisionApiRepository);
  private readonly decisionRepo = inject(DecisionApiRepository);
  private readonly toast = inject(ToastService);

  readonly mandatorFacade = inject(MandatorFacade);
  readonly authoringFacade = inject(AuthoringFacade);
  readonly metadataFacade = inject(MetadataFacade);
  readonly onboardingFacade = inject(OnboardingFacade);

  destinationMode: DestinationMode = 'EXISTING_CHALLENGER';
  targetRevisionId = '';
  newModelKey = 'pix.fraud';
  newModelName = 'Antifraude PIX';

  ruleName = 'PIX de Alto Valor';
  ruleId = 'R-PIX-DE-ALTO-VALOR';
  ruleDescription = '';
  idManuallyEdited = false;
  priority = 100;
  ruleMode: RuleMode = 'ACTIVE';
  decision = 'REVIEW';
  score = 60;
  scoreMode = 'ADD';
  reasonCodesCsv = 'HIGH_VALUE_PIX';
  validFrom = '';
  validUntil = '';
  outputJson = '';

  readonly showAdvanced = signal(false);
  readonly sessionCreatedRuleIds = signal<string[]>([]);

  conditionRoot: ConditionGroup = {
    type: 'GROUP',
    operator: 'AND',
    children: [createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 5000)],
  };

  testEventJson = JSON.stringify(
    {
      amount: 8900.0,
      payer: { accountId: 'acc-1001' },
      payee: { pixKey: 'fraude@evil-bank.com' },
      device: { country: 'RU', ip: '198.51.100.42' },
    },
    null,
    2
  );

  readonly testing = signal(false);
  readonly testResult = signal<EvaluationResult | null>(null);
  readonly testError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly cloning = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly savedRevision = signal<ModelRevision | null>(null);
  readonly copied = signal(false);

  readonly editableChallengers = computed(() =>
    this.authoringFacade.revisions().filter((r) => r.status === 'CHALLENGER')
  );

  readonly firstChampion = computed(() =>
    this.authoringFacade.revisions().find((r) => r.status === 'CHAMPION') ?? null
  );

  readonly availableDecisions = computed(() => {
    const rev = this.editableChallengers().find((r) => r.id === this.targetRevisionId);
    if (rev && rev.decisions.length > 0) return rev.decisions;
    return this.metadataFacade.metadata()?.defaultFraudDecisions ?? DEFAULT_DECISIONS;
  });

  readonly fieldSuggestions = computed(() => {
    const rev = this.editableChallengers().find((r) => r.id === this.targetRevisionId);
    const fromRev = rev
      ? [...rev.attributes.map((a) => a.name), ...rev.counters.map((c) => c.name), ...rev.precedents.map((p) => p.name)]
      : [];
    const common = ['amount', 'payer.accountId', 'payee.pixKey', 'device.country', 'device.ip', 'card.bin'];
    return Array.from(new Set([...fromRev, ...common]));
  });

  constructor() {
    effect(() => {
      const mandatorId = this.mandatorFacade.selectedMandatorId();
      if (mandatorId) {
        void this.authoringFacade.loadRevisions(mandatorId);
      }
    });

    effect(() => {
      const challengers = this.editableChallengers();
      if (challengers.length > 0 && !challengers.some((c) => c.id === this.targetRevisionId)) {
        this.targetRevisionId = challengers[0].id;
      }
    });
  }

  onRuleNameChange(): void {
    if (this.idManuallyEdited) return;
    const slug = this.ruleName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    this.ruleId = slug ? `R-${slug.slice(0, 32)}` : 'R-NOVA-REGRA';
  }

  applyTemplate(tpl: 'PIX_HIGH_VALUE' | 'FOREIGN_BLOCK' | 'BLACKLIST_KEY' | 'NIGHT_HIGH_RISK'): void {
    this.idManuallyEdited = false;
    this.testResult.set(null);
    this.testError.set(null);
    this.savedRevision.set(null);

    if (tpl === 'PIX_HIGH_VALUE') {
      this.ruleName = 'PIX Acima de R$ 5.000';
      this.priority = 80;
      this.decision = 'REVIEW';
      this.score = 60;
      this.reasonCodesCsv = 'HIGH_VALUE_PIX';
      this.conditionRoot = {
        type: 'GROUP',
        operator: 'AND',
        children: [createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 5000)],
      };
    } else if (tpl === 'FOREIGN_BLOCK') {
      this.ruleName = 'PIX Alto Valor Fora do Brasil';
      this.priority = 100;
      this.decision = 'DECLINE';
      this.score = 95;
      this.reasonCodesCsv = 'FOREIGN_HIGH_VALUE';
      this.conditionRoot = {
        type: 'GROUP',
        operator: 'AND',
        children: [
          createDefaultConditionLeaf('amount', 'GREATER_THAN', 3000),
          createDefaultConditionLeaf('device.country', 'NOT_EQUALS', 'BR'),
        ],
      };
    } else if (tpl === 'BLACKLIST_KEY') {
      this.ruleName = 'Chave PIX em Lista Restritiva';
      this.priority = 120;
      this.decision = 'DECLINE';
      this.score = 100;
      this.reasonCodesCsv = 'BLACKLISTED_PIX_KEY';
      this.conditionRoot = {
        type: 'GROUP',
        operator: 'AND',
        children: [createDefaultConditionLeaf('payee.pixKey', 'IN_LIST', 'blocked_pix_keys')],
      };
    } else {
      this.ruleName = 'PIX na Madrugada Acima de R$ 1.000';
      this.priority = 90;
      this.decision = 'CHALLENGE';
      this.score = 70;
      this.reasonCodesCsv = 'NIGHT_TIME_PIX';
      this.conditionRoot = {
        type: 'GROUP',
        operator: 'AND',
        children: [
          createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 1000),
          createDefaultConditionLeaf('_timestamp', 'TIME_OF_DAY_BETWEEN', ['00:00', '05:59']),
        ],
      };
    }
    this.onRuleNameChange();
  }

  loadTestSample(kind: 'MATCH' | 'NORMAL'): void {
    this.testEventJson = JSON.stringify(
      kind === 'MATCH'
        ? {
            amount: 8900.0,
            payer: { accountId: 'acc-1001' },
            payee: { pixKey: 'fraude@evil-bank.com' },
            device: { country: 'RU', ip: '198.51.100.42' },
          }
        : {
            amount: 145.5,
            payer: { accountId: 'acc-regular' },
            payee: { pixKey: 'padaria@pix.br' },
            device: { country: 'BR', ip: '177.22.14.8' },
          },
      null,
      2
    );
    void this.runLiveTest();
  }

  onConditionRootChange(next: ConditionNode): void {
    this.conditionRoot = next.type === 'GROUP'
      ? next
      : { type: 'GROUP', operator: 'AND', children: [next] };
  }

  buildRuleDefinition(): RuleDefinition {
    const condition: ConditionNode =
      this.conditionRoot.operator === 'AND' && this.conditionRoot.children.length === 1
        ? this.conditionRoot.children[0]
        : this.conditionRoot;

    const reasonCodes = this.reasonCodesCsv
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    let parsedOutput: Record<string, unknown> = {};
    if (this.outputJson.trim()) {
      try {
        const candidate = JSON.parse(this.outputJson);
        if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
          parsedOutput = candidate as Record<string, unknown>;
        }
      } catch {
        // Invalid JSON is validated before saving
      }
    }

    return {
      id: this.ruleId.trim() || 'R-NOVA-REGRA',
      name: this.ruleName.trim() || 'Nova Regra',
      description: this.ruleDescription.trim() || null,
      priority: Number(this.priority) || 0,
      mode: this.ruleMode,
      validFrom: this.validFrom.trim() || null,
      validUntil: this.validUntil.trim() || null,
      condition,
      score: Number(this.score) || 0,
      scoreMode: this.scoreMode || 'ADD',
      decision: this.decision || 'REVIEW',
      reasonCodes,
      output: parsedOutput,
    };
  }

  ruleJsonPreview(): string {
    return JSON.stringify(this.buildRuleDefinition(), null, 2);
  }

  humanConditionSummary(node: ConditionNode): string {
    if (node.type === 'CONDITION') {
      const rhs = node.valueField ? `[campo: ${node.valueField}]` : JSON.stringify(node.value ?? null);
      return `${node.field || '?'} ${node.operator} ${rhs}`;
    }
    const joiner = node.operator === 'OR' ? ' OU ' : ' E ';
    const inner = node.children.map((c) => this.humanConditionSummary(c)).join(joiner);
    return node.operator === 'NOT' ? `NÃO (${inner})` : `(${inner})`;
  }

  async runLiveTest(): Promise<void> {
    this.testError.set(null);
    let facts: Record<string, unknown>;
    try {
      facts = JSON.parse(this.testEventJson);
    } catch {
      this.testError.set('JSON do evento de teste inválido. Verifique a sintaxe.');
      return;
    }

    const mandatorId = this.mandatorFacade.selectedMandatorId() || 'sandbox';
    const decisions = this.availableDecisions();
    const inlineRevision: ModelRevision = {
      id: 'rule-builder-preview',
      mandatorId,
      key: 'rule.builder.preview',
      name: 'Preview Criador de Regras',
      description: null,
      version: 1,
      status: 'CHALLENGER',
      executionStrategy: 'ALL_MATCHES',
      attributes: [],
      decisions,
      defaultDecision: decisions[0]?.code ?? 'APPROVE',
      counters: [],
      precedents: [],
      rules: [this.buildRuleDefinition()],
      finalRules: [],
      defaultOutput: {},
    };

    this.testing.set(true);
    try {
      const res = await firstValueFrom(
        this.decisionRepo.evaluateInlineSandbox(inlineRevision, {
          eventId: `rule-test-${Date.now()}`,
          timestamp: new Date().toISOString(),
          facts,
          actualLabel: null,
        })
      );
      this.testResult.set(res);
    } catch (err: any) {
      this.testError.set(err?.error?.detail ?? 'Erro ao testar a regra no Sandbox.');
    } finally {
      this.testing.set(false);
    }
  }

  canSave(): boolean {
    if (!this.mandatorFacade.selectedMandatorId()) return false;
    if (!this.ruleName.trim() || !this.ruleId.trim()) return false;
    if (this.destinationMode === 'EXISTING_CHALLENGER') {
      return Boolean(this.targetRevisionId);
    }
    return Boolean(this.newModelKey.trim() && this.newModelName.trim());
  }

  async saveRule(resetForNext = false): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;

    if (this.outputJson.trim()) {
      try {
        const parsed = JSON.parse(this.outputJson);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          this.saveError.set('Output customizado deve ser um objeto JSON válido (ex.: {"action":"BLOCK"}).');
          return;
        }
      } catch {
        this.saveError.set('JSON do Output customizado inválido. Verifique a sintaxe.');
        return;
      }
    }

    this.saveError.set(null);
    this.savedRevision.set(null);
    this.saving.set(true);

    try {
      const newRule = this.buildRuleDefinition();
      let result: ModelRevision;

      if (this.destinationMode === 'EXISTING_CHALLENGER') {
        const target = this.editableChallengers().find((r) => r.id === this.targetRevisionId);
        if (!target) {
          this.saveError.set('Selecione um Challenger editável de destino.');
          return;
        }
        const filtered = target.rules.filter((r) => r.id !== newRule.id);
        const updated: ModelRevision = {
          ...target,
          rules: [...filtered, newRule],
        };
        result = await firstValueFrom(
          this.revisionRepo.updateChallenger(mandatorId, target.id, updated)
        );
      } else {
        const draft = createStarterRevisionDraft(
          mandatorId,
          this.newModelKey.trim(),
          this.newModelName.trim(),
          this.availableDecisions()
        );
        const payload: ModelRevision = {
          ...draft,
          rules: [newRule],
        };
        result = await firstValueFrom(this.revisionRepo.createChallenger(mandatorId, payload));
      }

      await this.authoringFacade.loadRevisions(mandatorId);
      this.savedRevision.set(result);
      this.sessionCreatedRuleIds.update((list) => [...list, newRule.id]);
      this.toast.success(
        'Regra salva com sucesso!',
        `${newRule.id} adicionada em ${result.key} v${result.version}.`
      );

      if (resetForNext) {
        this.destinationMode = 'EXISTING_CHALLENGER';
        this.targetRevisionId = result.id;
        this.idManuallyEdited = false;
        const nextNum = result.rules.length + 1;
        this.ruleName = `Nova Regra ${nextNum}`;
        this.ruleId = `R-NOVA-REGRA-${nextNum}`;
        this.ruleDescription = '';
        this.validFrom = '';
        this.validUntil = '';
        this.outputJson = '';
        this.reasonCodesCsv = '';
        this.conditionRoot = createDefaultConditionGroup('AND');
        this.testResult.set(null);
      }
    } catch (err: any) {
      this.saveError.set(err?.error?.detail ?? 'Erro ao salvar a regra no backend.');
    } finally {
      this.saving.set(false);
    }
  }

  async cloneChampionToChallenger(champ: ModelRevision): Promise<void> {
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (!mandatorId) return;
    this.cloning.set(true);
    try {
      const cloned = await firstValueFrom(this.revisionRepo.clone(mandatorId, champ.id));
      await this.authoringFacade.loadRevisions(mandatorId);
      this.targetRevisionId = cloned.id;
      this.toast.success('Challenger criado!', `${cloned.key} v${cloned.version} pronto para receber sua nova regra.`);
    } catch (err: any) {
      this.saveError.set(err?.error?.detail ?? 'Erro ao clonar Champion.');
    } finally {
      this.cloning.set(false);
    }
  }

  async provisionDemo(): Promise<void> {
    await this.onboardingFacade.provisionPixDemoScenario();
    const mandatorId = this.mandatorFacade.selectedMandatorId();
    if (mandatorId) {
      await this.authoringFacade.loadRevisions(mandatorId);
    }
  }

  openInSimulator(rev: ModelRevision): void {
    void this.router.navigate(['/playground'], {
      queryParams: { revisionId: rev.id, mode: 'PLAYGROUND' },
    });
  }

  copyRuleJson(): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(this.ruleJsonPreview());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    }
  }

  decisionBadgeClass(code: string): string {
    if (code === 'APPROVE' || code === 'ALLOW') return 'badge-champion';
    if (code === 'DECLINE' || code === 'BLOCK') return 'badge-danger';
    if (code === 'REVIEW') return 'badge-challenger';
    return 'badge-info';
  }
}
