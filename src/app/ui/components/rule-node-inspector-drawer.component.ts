import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConditionGroup, ConditionLeaf, ConditionNode, LogicalOperator } from '../../domain/condition.models';
import { RuleTrace } from '../../domain/evaluation.models';
import { DecisionDefinition } from '../../domain/metadata.models';
import { ModelRevision, RuleDefinition, RuleMode } from '../../domain/revision.models';
import { ConditionTraceTreeComponent } from './condition-trace-tree.component';

export interface RuleQuickEditEvent {
  originalRuleId: string;
  updatedRule: RuleDefinition;
}

interface EditableLeafRow {
  field: string;
  operator: string;
  rawValue: string;
}

const DEFAULT_OPERATOR_OPTIONS = [
  'EQUALS',
  'NOT_EQUALS',
  'GREATER_THAN',
  'GREATER_THAN_OR_EQUALS',
  'LESS_THAN',
  'LESS_THAN_OR_EQUALS',
  'BETWEEN',
  'IN',
  'NOT_IN',
  'IN_LIST',
  'NOT_IN_LIST',
  'CONTAINS',
  'CONTAINS_IGNORE_CASE',
  'STARTS_WITH',
  'ENDS_WITH',
  'MATCHES_REGEX',
  'IS_NULL',
  'IS_NOT_NULL',
];

@Component({
  selector: 'ygg-rule-node-inspector-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, ConditionTraceTreeComponent],
  template: `
    <div class="inspector-drawer" (click)="$event.stopPropagation()">
      <!-- Header -->
      <div class="inspector-head">
        <div class="row" style="gap: 8px; flex-wrap: wrap;">
          <span class="badge" [class.badge-champion]="trace?.matched" [class.badge-info]="!trace?.matched">
            {{ isFinalRule ? 'Final Rule' : 'Regra' }}
          </span>
          <strong style="font-size: 14px;">{{ displayName() }}</strong>
          <span class="mono muted" style="font-size: 12px;">({{ ruleId }})</span>
          @if (trace) {
            <span class="mono muted" style="font-size: 11.5px;">· {{ formatLatency(trace.durationMicros) }}</span>
          }
        </div>

        <div class="row" style="gap: 6px; flex-wrap: wrap;">
          <div class="drawer-tabs" role="tablist">
            <button
              type="button"
              class="drawer-tab"
              [class.drawer-tab-active]="activeTab() === 'TRACE'"
              (click)="activeTab.set('TRACE')"
            >
              <span class="material-symbols-outlined" style="font-size: 14px;">account_tree</span>
              Trace &amp; Condições
            </button>
            @if (rule && !isFinalRule) {
              <button
                type="button"
                class="drawer-tab"
                [class.drawer-tab-active]="activeTab() === 'EDIT'"
                (click)="activeTab.set('EDIT')"
              >
                <span class="material-symbols-outlined" style="font-size: 14px;">edit_note</span>
                Edição Rápida
              </button>
            }
          </div>

          <button class="btn btn-xs" type="button" (click)="close.emit()">Fechar</button>
        </div>
      </div>

      <!-- TAB 1: TRACE & CONDITIONS -->
      @if (activeTab() === 'TRACE') {
        @if (trace?.conditionTrace; as condTrace) {
          <ygg-condition-trace-tree [trace]="condTrace" />
        } @else if (trace) {
          <div class="muted" style="font-size: 12.5px;">
            {{ trace.skipped ? 'Regra pulada (modo DISABLED ou fora da janela de vigência).' : 'Sem árvore de condição detalhada (use TraceLevel.FULL).' }}
          </div>
        } @else if (rule) {
          <div class="muted" style="font-size: 12.5px;">
            Nenhuma simulação executada ainda. Clique em <strong>Simular Fluxo</strong> ou alterne para
            <strong>Edição Rápida</strong> para ajustar esta regra e testar em tempo real.
          </div>
        }
      }

      <!-- TAB 2: QUICK EDIT (WHAT-IF / CHALLENGER / CLONE) -->
      @if (activeTab() === 'EDIT' && rule && !isFinalRule) {
        <div class="quick-edit-body">
          @if (revision && simulatorMode !== 'INLINE' && revision.status === 'CHAMPION') {
            <div class="champion-lock-banner">
              <span class="material-symbols-outlined" style="font-size: 16px;">verified_user</span>
              <span>
                <strong>Champion imutável (4-Olhos):</strong> teste alterações em modo <strong>What-If</strong> agora mesmo ou clique em
                <strong>Clonar como Challenger</strong> para gravar uma nova versão.
              </span>
            </div>
          }

          <!-- Rule Metadata Grid -->
          <div class="edit-grid">
            <div class="edit-field edit-span-2">
              <label class="edit-label">Nome da Regra</label>
              <input class="input" [(ngModel)]="editName" />
            </div>
            <div class="edit-field">
              <label class="edit-label">Modo</label>
              <select class="select" [(ngModel)]="editMode">
                <option value="ACTIVE">ACTIVE (Produção)</option>
                <option value="SHADOW">SHADOW (Observação)</option>
                <option value="DISABLED">DISABLED (Desativada)</option>
              </select>
            </div>
            <div class="edit-field">
              <label class="edit-label">Prioridade</label>
              <input class="input mono" type="number" [(ngModel)]="editPriority" />
            </div>
            <div class="edit-field">
              <label class="edit-label">Decisão</label>
              <select class="select mono" [(ngModel)]="editDecision">
                <option value="">(Apenas Score)</option>
                @for (dec of availableDecisions(); track dec.code) {
                  <option [value]="dec.code">{{ dec.code }} — {{ dec.label }}</option>
                }
              </select>
            </div>
            <div class="edit-field">
              <label class="edit-label">Score</label>
              <input class="input mono" type="number" [(ngModel)]="editScore" />
            </div>
            <div class="edit-field edit-span-2">
              <label class="edit-label">Reason Codes (separados por vírgula)</label>
              <input class="input mono" [(ngModel)]="editReasonCodes" placeholder="HIGH_VALUE_PIX, RISK_ALERT" />
            </div>
          </div>

          <!-- Condition Leaves Editor -->
          <div class="conditions-box">
            <div class="row" style="justify-content: space-between; margin-bottom: 8px; gap: 8px; flex-wrap: wrap;">
              <div class="row" style="gap: 8px;">
                <span class="edit-label" style="margin: 0;">CONDIÇÕES DA REGRA</span>
                @if (leafRows.length > 1 || isGroupCondition) {
                  <select class="select select-compact mono" [(ngModel)]="groupOperator">
                    <option value="AND">AND (todas verdadeiras)</option>
                    <option value="OR">OR (qualquer verdadeira)</option>
                    <option value="NOT">NOT (negar)</option>
                  </select>
                }
              </div>
              <button type="button" class="btn btn-xs" (click)="addLeafRow()">
                + Condição
              </button>
            </div>

            @if (hasNestedSubgroups) {
              <div class="muted" style="font-size: 11.5px; margin-bottom: 8px;">
                Esta regra possui subgrupos aninhados — as condições de topo abaixo serão atualizadas preservando a estrutura restante.
              </div>
            }

            <div class="leaf-rows">
              @for (row of leafRows; track $index; let idx = $index) {
                <div class="leaf-row">
                  <input class="input mono" [(ngModel)]="row.field" placeholder="amount ou device.country" />
                  <select class="select mono" [(ngModel)]="row.operator">
                    @for (op of operatorOptions(); track op) {
                      <option [value]="op">{{ op }}</option>
                    }
                  </select>
                  <input
                    class="input mono"
                    [(ngModel)]="row.rawValue"
                    [disabled]="row.operator === 'IS_NULL' || row.operator === 'IS_NOT_NULL'"
                    placeholder="valor (ex: 5000 ou [BR, US])"
                  />
                  @if (leafRows.length > 1) {
                    <button
                      type="button"
                      class="btn btn-xs"
                      (click)="removeLeafRow(idx)"
                      title="Remover condição"
                    >
                      <span class="material-symbols-outlined" style="font-size: 14px;">delete</span>
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Action Bar -->
          <div class="edit-actions">
            <button
              type="button"
              class="btn btn-primary btn-xs"
              [disabled]="busy"
              (click)="emitTestWhatIf()"
            >
              <span class="material-symbols-outlined" style="font-size: 15px;">bolt</span>
              {{ simulatorMode === 'INLINE' ? 'Aplicar no JSON & Simular' : 'Testar What-If Agora' }}
            </button>

            @if (simulatorMode !== 'INLINE' && revision?.status === 'CHALLENGER') {
              <button
                type="button"
                class="btn btn-xs btn-save-accent"
                [disabled]="busy"
                (click)="emitSaveToChallenger()"
              >
                <span class="material-symbols-outlined" style="font-size: 15px;">save</span>
                Salvar no Challenger
              </button>
            }

            @if (simulatorMode !== 'INLINE' && revision?.status === 'CHAMPION') {
              <button
                type="button"
                class="btn btn-xs btn-save-accent"
                [disabled]="busy"
                (click)="emitCloneAsChallenger()"
              >
                <span class="material-symbols-outlined" style="font-size: 15px;">content_copy</span>
                Clonar como Challenger
              </button>
            }

            <button type="button" class="btn btn-xs" (click)="resetFormFromRule()">Restaurar</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .inspector-drawer {
      margin-top: 4px;
      padding: 14px 16px;
      border-radius: var(--radius);
      background: var(--bg-surface);
      border: 1.5px solid var(--border-strong);
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .inspector-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .drawer-tabs {
      display: inline-flex;
      gap: 3px;
      padding: 3px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .drawer-tab {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .drawer-tab-active {
      background: var(--bg-surface);
      color: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .quick-edit-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .champion-lock-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: var(--radius-sm);
      background: var(--warning-bg);
      color: var(--on-warning-bg);
      border: 1px solid var(--warning);
      font-size: 12px;
    }
    .edit-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .edit-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .edit-span-2 {
      grid-column: span 2;
    }
    .edit-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
      text-transform: uppercase;
    }
    .conditions-box {
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .select-compact {
      padding: 3px 8px;
      font-size: 11.5px;
      width: auto;
    }
    .leaf-rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .leaf-row {
      display: grid;
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.1fr) minmax(0, 1.3fr) auto;
      gap: 8px;
      align-items: center;
    }
    .edit-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding-top: 4px;
    }
    .btn-save-accent {
      border-color: var(--success);
      color: var(--success);
      background: var(--success-bg);
    }
    @media (max-width: 780px) {
      .edit-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .leaf-row {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class RuleNodeInspectorDrawerComponent implements OnChanges {
  @Input() ruleId = '';
  @Input() rule: RuleDefinition | null = null;
  @Input() trace: RuleTrace | null = null;
  @Input() revision: ModelRevision | null = null;
  @Input() isFinalRule = false;
  @Input() simulatorMode: 'INLINE' | 'PLAYGROUND' | 'LIVE' = 'PLAYGROUND';
  @Input() operators: string[] = [];
  @Input() busy = false;

  @Output() readonly close = new EventEmitter<void>();
  @Output() readonly testWhatIf = new EventEmitter<RuleQuickEditEvent>();
  @Output() readonly saveToChallenger = new EventEmitter<RuleQuickEditEvent>();
  @Output() readonly cloneAsChallenger = new EventEmitter<RuleQuickEditEvent>();

  readonly activeTab = signal<'TRACE' | 'EDIT'>('TRACE');

  editName = '';
  editMode: RuleMode = 'ACTIVE';
  editPriority = 100;
  editDecision = '';
  editScore = 0;
  editReasonCodes = '';
  isGroupCondition = false;
  hasNestedSubgroups = false;
  groupOperator: LogicalOperator = 'AND';
  leafRows: EditableLeafRow[] = [];
  private preservedSubgroups: ConditionNode[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['rule'] || changes['ruleId'] || changes['isFinalRule']) {
      this.resetFormFromRule();
      if (!this.trace && this.rule && !this.isFinalRule) {
        this.activeTab.set('EDIT');
      } else if (this.isFinalRule) {
        this.activeTab.set('TRACE');
      }
    }
  }

  displayName(): string {
    return this.trace?.ruleName || this.rule?.name || this.ruleId;
  }

  operatorOptions(): string[] {
    const base = this.operators.length > 0 ? this.operators : DEFAULT_OPERATOR_OPTIONS;
    const merged = new Set(base);
    for (const row of this.leafRows) {
      if (row.operator) merged.add(row.operator);
    }
    return Array.from(merged);
  }

  availableDecisions(): DecisionDefinition[] {
    if (this.revision && this.revision.decisions.length > 0) {
      return this.revision.decisions;
    }
    return [
      { code: 'APPROVE', label: 'Aprovar', severity: 10, color: '#10b981' },
      { code: 'CHALLENGE', label: 'Desafio 2FA', severity: 50, color: '#38bdf8' },
      { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#f59e0b' },
      { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#ef4444' },
    ];
  }

  resetFormFromRule(): void {
    if (!this.rule) {
      this.leafRows = [];
      return;
    }
    this.editName = this.rule.name;
    this.editMode = this.rule.mode;
    this.editPriority = this.rule.priority;
    this.editDecision = this.rule.decision ?? '';
    this.editScore = this.rule.score ?? 0;
    this.editReasonCodes = (this.rule.reasonCodes ?? []).join(', ');
    this.preservedSubgroups = [];
    this.hasNestedSubgroups = false;

    const cond = this.rule.condition;
    if (cond && cond.type === 'GROUP') {
      this.isGroupCondition = true;
      this.groupOperator = cond.operator;
      const leaves: EditableLeafRow[] = [];
      for (const child of cond.children) {
        if (child.type === 'CONDITION') {
          leaves.push(this.toEditableLeaf(child));
        } else {
          this.preservedSubgroups.push(structuredClone(child));
          this.hasNestedSubgroups = true;
        }
      }
      this.leafRows = leaves.length > 0 ? leaves : [{ field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', rawValue: '5000' }];
    } else if (cond && cond.type === 'CONDITION') {
      this.isGroupCondition = false;
      this.groupOperator = 'AND';
      this.leafRows = [this.toEditableLeaf(cond)];
    } else {
      this.isGroupCondition = false;
      this.groupOperator = 'AND';
      this.leafRows = [{ field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', rawValue: '5000' }];
    }
  }

  addLeafRow(): void {
    this.leafRows.push({ field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', rawValue: '1000' });
    this.isGroupCondition = this.leafRows.length > 1;
  }

  removeLeafRow(index: number): void {
    if (this.leafRows.length <= 1) return;
    this.leafRows.splice(index, 1);
  }

  emitTestWhatIf(): void {
    const updated = this.buildUpdatedRule();
    if (updated) {
      this.testWhatIf.emit({ originalRuleId: this.ruleId, updatedRule: updated });
    }
  }

  emitSaveToChallenger(): void {
    const updated = this.buildUpdatedRule();
    if (updated) {
      this.saveToChallenger.emit({ originalRuleId: this.ruleId, updatedRule: updated });
    }
  }

  emitCloneAsChallenger(): void {
    const updated = this.buildUpdatedRule();
    if (updated) {
      this.cloneAsChallenger.emit({ originalRuleId: this.ruleId, updatedRule: updated });
    }
  }

  formatLatency(micros: number): string {
    return micros >= 1000 ? `${(micros / 1000).toFixed(2)} ms` : `${micros} µs`;
  }

  private buildUpdatedRule(): RuleDefinition | null {
    if (!this.rule) return null;

    const builtLeaves: ConditionLeaf[] = this.leafRows
      .filter((r) => r.field.trim().length > 0)
      .map((row) => ({
        type: 'CONDITION' as const,
        field: row.field.trim(),
        operator: row.operator || 'EQUALS',
        value:
          row.operator === 'IS_NULL' || row.operator === 'IS_NOT_NULL'
            ? null
            : this.parseSmartValue(row.rawValue),
      }));

    let condition: ConditionNode;
    const allChildren: ConditionNode[] = [...builtLeaves, ...this.preservedSubgroups];
    if (allChildren.length === 1 && !this.isGroupCondition && this.groupOperator !== 'NOT') {
      condition = allChildren[0];
    } else {
      const group: ConditionGroup = {
        type: 'GROUP',
        operator: this.groupOperator,
        children: allChildren.length > 0 ? allChildren : [this.rule.condition],
      };
      condition = group;
    }

    const parsedReasons = this.editReasonCodes
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    return {
      ...structuredClone(this.rule),
      name: this.editName.trim() || this.rule.name,
      mode: this.editMode,
      priority: Number.isFinite(Number(this.editPriority)) ? Number(this.editPriority) : this.rule.priority,
      decision: this.editDecision.trim() || null,
      score: Number.isFinite(Number(this.editScore)) ? Number(this.editScore) : 0,
      reasonCodes: parsedReasons,
      condition,
    };
  }

  private toEditableLeaf(leaf: ConditionLeaf): EditableLeafRow {
    const val = leaf.value;
    let rawValue = '';
    if (Array.isArray(val)) {
      rawValue = JSON.stringify(val);
    } else if (val !== null && val !== undefined) {
      rawValue = typeof val === 'object' ? JSON.stringify(val) : String(val);
    }
    return {
      field: leaf.field,
      operator: leaf.operator,
      rawValue,
    };
  }

  private parseSmartValue(raw: string): unknown {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed === 'null') return null;
    if (!Number.isNaN(Number(trimmed))) {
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
}
