import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConditionNode, createDefaultConditionGroup, createDefaultConditionLeaf } from '../../domain/condition.models';
import { DecisionDefinition } from '../../domain/metadata.models';
import { RuleDefinition, RuleMode } from '../../domain/revision.models';
import { ConditionTreeBuilderComponent } from './condition-tree-builder.component';

interface ChipToken {
  kind: 'kw' | 'field' | 'op' | 'val' | 'paren';
  text: string;
}

@Component({
  selector: 'ygg-rule-chip-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, ConditionTreeBuilderComponent],
  template: `
    <!-- Top Filter & Action Toolbar -->
    <div class="studio-toolbar">
      <div class="row" style="gap: 8px; flex-wrap: wrap; flex: 1;">
        <div class="search-wrap">
          <span class="material-symbols-outlined muted" style="font-size: 16px;">search</span>
          <input
            class="search-bare"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Buscar regra por nome, ID, campo ou motivo..."
          />
        </div>

        <div class="pill-strip">
          <button type="button" class="filter-pill" [class.filter-pill-active]="decisionFilter() === 'ALL'" (click)="decisionFilter.set('ALL')">
            Todas <span class="mono">({{ rules.length }})</span>
          </button>
          <button type="button" class="filter-pill" [class.filter-pill-active]="decisionFilter() === 'DECLINE'" (click)="decisionFilter.set('DECLINE')">
            DECLINE <span class="mono">({{ countByDecision('DECLINE') }})</span>
          </button>
          <button type="button" class="filter-pill" [class.filter-pill-active]="decisionFilter() === 'REVIEW'" (click)="decisionFilter.set('REVIEW')">
            REVIEW <span class="mono">({{ countByDecision('REVIEW') }})</span>
          </button>
          <button type="button" class="filter-pill" [class.filter-pill-active]="decisionFilter() === 'CHALLENGE'" (click)="decisionFilter.set('CHALLENGE')">
            CHALLENGE <span class="mono">({{ countByDecision('CHALLENGE') }})</span>
          </button>
          <button type="button" class="filter-pill" [class.filter-pill-active]="decisionFilter() === 'SHADOW'" (click)="decisionFilter.set('SHADOW')">
            SHADOW <span class="mono">({{ countByMode('SHADOW') }})</span>
          </button>
        </div>
      </div>

      @if (editable) {
        <div class="row" style="gap: 6px; flex-wrap: wrap;">
          <button type="button" class="btn btn-xs" (click)="sortByPriority()" title="Ordenar da maior prioridade para a menor">
            ↓ Prioridade
          </button>
          <button type="button" class="btn btn-xs" (click)="addPreset('HIGH_VALUE')">+ Valor</button>
          <button type="button" class="btn btn-xs" (click)="addPreset('DENYLIST')">+ Lista</button>
          <button type="button" class="btn btn-primary btn-xs" (click)="addNewAndEdit()">
            <span class="material-symbols-outlined" style="font-size: 15px;">add</span>
            Nova Regra
          </button>
        </div>
      }
    </div>

    <!-- Bulk Action Bar (appears when 1+ rules checked) -->
    @if (editable && selectedRuleIds().size > 0) {
      <div class="bulk-bar">
        <span class="mono" style="font-size: 12px; font-weight: 600;">
          {{ selectedRuleIds().size }} regra(s) selecionada(s)
        </span>
        <span class="spacer"></span>
        <button type="button" class="btn btn-xs" (click)="bulkSetMode('ACTIVE')">Ativar</button>
        <button type="button" class="btn btn-xs" (click)="bulkSetMode('SHADOW')">Mover p/ Shadow</button>
        <button type="button" class="btn btn-xs" (click)="bulkSetMode('DISABLED')">Desativar</button>
        <button type="button" class="btn btn-danger btn-xs" (click)="bulkDelete()">Excluir</button>
        <button type="button" class="btn btn-xs" (click)="clearSelection()">Limpar</button>
      </div>
    }

    <!-- Clean Scannable Chip Rows (scales effortlessly to 30+ rules!) -->
    <div class="chip-rules-list">
      @for (rule of filteredRules(); track rule) {
        <article
          class="chip-rule-row"
          [class.chip-rule-selected]="editingRule() === rule"
          [class.chip-rule-disabled]="rule.mode === 'DISABLED'"
          (click)="openDrawer(rule)"
        >
          <div class="chip-row-top">
            <div class="row" style="gap: 8px; min-width: 0; flex: 1;">
              @if (editable) {
                <input
                  type="checkbox"
                  [checked]="selectedRuleIds().has(rule.id)"
                  (click)="$event.stopPropagation()"
                  (change)="toggleSelect(rule.id)"
                  aria-label="Selecionar regra"
                />
              }
              <span
                class="status-dot"
                [class.dot-active]="rule.mode === 'ACTIVE'"
                [class.dot-shadow]="rule.mode === 'SHADOW'"
                [class.dot-disabled]="rule.mode === 'DISABLED'"
                [title]="rule.mode"
              ></span>
              <span class="prio-tag mono">P{{ rule.priority }}</span>
              <strong class="rule-title-text">{{ rule.name }}</strong>
              <span class="mono muted" style="font-size: 11.5px;">{{ rule.id }}</span>
              @if (rule.mode !== 'ACTIVE') {
                <span class="badge mono" [class.badge-challenger]="rule.mode === 'SHADOW'" [class.badge-archived]="rule.mode === 'DISABLED'">
                  {{ rule.mode }}
                </span>
              }
            </div>

            <div class="row" style="gap: 8px; flex-shrink: 0;" (click)="$event.stopPropagation()">
              <span class="score-pill mono">
                {{ rule.scoreMode === 'SET' ? '=' : (rule.scoreMode === 'MAXIMUM' ? 'max' : '+') }}{{ rule.score ?? 0 }} pts
              </span>
              <span class="badge mono" [ngClass]="decisionBadgeClass(rule.decision)">
                {{ rule.decision || 'SCORE' }}
              </span>

              @if (editable) {
                <button
                  type="button"
                  class="icon-btn"
                  [title]="rule.mode === 'ACTIVE' ? 'Colocar em SHADOW' : (rule.mode === 'SHADOW' ? 'Desativar' : 'Ativar')"
                  (click)="cycleMode(rule)"
                >
                  <span class="material-symbols-outlined" style="font-size: 16px;">
                    {{ rule.mode === 'ACTIVE' ? 'toggle_on' : 'toggle_off' }}
                  </span>
                </button>
                <button type="button" class="icon-btn" title="Duplicar regra" (click)="duplicate(rule)">
                  <span class="material-symbols-outlined" style="font-size: 15px;">content_copy</span>
                </button>
                <button type="button" class="icon-btn" title="Editar regra no painel lateral" (click)="openDrawer(rule)">
                  <span class="material-symbols-outlined" style="font-size: 15px;">edit</span>
                </button>
              } @else {
                <button type="button" class="icon-btn" title="Inspecionar regra" (click)="openDrawer(rule)">
                  <span class="material-symbols-outlined" style="font-size: 15px;">visibility</span>
                </button>
              }
            </div>
          </div>

          <!-- Readable Colored Condition Chips Sentence -->
          <div class="chips-expression">
            <span class="expr-kw">SE</span>
            @for (tok of tokenizeCondition(rule.condition); track $index) {
              @if (tok.kind === 'kw') {
                <span class="expr-logic">{{ tok.text }}</span>
              } @else if (tok.kind === 'field') {
                <span class="expr-field mono">{{ tok.text }}</span>
              } @else if (tok.kind === 'op') {
                <span class="expr-op mono">{{ tok.text }}</span>
              } @else if (tok.kind === 'val') {
                <span class="expr-val mono">{{ tok.text }}</span>
              } @else {
                <span class="expr-paren mono">{{ tok.text }}</span>
              }
            }
            @if (rule.reasonCodes.length > 0) {
              <span class="expr-reasons mono">· {{ rule.reasonCodes.join(', ') }}</span>
            }
          </div>
        </article>
      } @empty {
        <div class="empty-rules-box muted">
          Nenhuma regra encontrada para este filtro.
          @if (editable) {
            <button type="button" class="btn btn-primary btn-xs" style="margin-left: 8px;" (click)="addNewAndEdit()">
              + Criar primeira regra
            </button>
          }
        </div>
      }
    </div>

    <!-- SLIDE-OVER RULE EDITOR DRAWER -->
    @if (editingRule(); as rule) {
      <div class="drawer-backdrop" (click)="closeDrawer()"></div>
      <aside class="rule-drawer" role="dialog" aria-label="Editor da Regra">
        <header class="drawer-header">
          <div>
            <div class="row" style="gap: 8px;">
              <span class="badge badge-info mono">{{ editable ? 'EDITANDO REGRA' : 'INSPEÇÃO (SOMENTE LEITURA)' }}</span>
              <span class="mono muted" style="font-size: 12px;">{{ rule.id }}</span>
            </div>
            <h3 style="margin: 6px 0 0; font-size: 17px;">{{ rule.name || 'Sem nome' }}</h3>
          </div>
          <div class="row" style="gap: 6px;">
            @if (editable) {
              <button type="button" class="btn btn-xs" (click)="duplicate(rule)">Duplicar</button>
              <button type="button" class="btn btn-danger btn-xs" (click)="removeRule(rule)">Excluir</button>
            }
            <button type="button" class="btn btn-xs" (click)="closeDrawer()">Fechar ✕</button>
          </div>
        </header>

        <div class="drawer-body">
          <!-- Identity -->
          <section class="drawer-section">
            <div class="section-label">IDENTIDADE &amp; CONTROLE</div>
            <div class="grid-2" style="gap: 10px; margin-bottom: 10px;">
              <div>
                <label class="field-label">ID da Regra</label>
                <input class="input mono" [(ngModel)]="rule.id" [disabled]="!editable" />
              </div>
              <div>
                <label class="field-label">Nome</label>
                <input class="input" [(ngModel)]="rule.name" [disabled]="!editable" />
              </div>
            </div>

            <div class="grid-3" style="gap: 10px; margin-bottom: 10px;">
              <div>
                <label class="field-label">Modo</label>
                <select class="select mono" [(ngModel)]="rule.mode" [disabled]="!editable">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SHADOW">SHADOW</option>
                  <option value="DISABLED">DISABLED</option>
                </select>
              </div>
              <div>
                <label class="field-label">Prioridade</label>
                <input class="input mono" type="number" [(ngModel)]="rule.priority" [disabled]="!editable" />
              </div>
              <div>
                <label class="field-label">Decisão</label>
                <select class="select mono" [(ngModel)]="rule.decision" [disabled]="!editable">
                  <option [ngValue]="null">(Apenas score)</option>
                  @for (d of decisions; track d.code) {
                    <option [value]="d.code">{{ d.code }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="grid-3" style="gap: 10px;">
              <div>
                <label class="field-label">Score</label>
                <input class="input mono" type="number" [(ngModel)]="rule.score" [disabled]="!editable" />
              </div>
              <div>
                <label class="field-label">ScoreMode</label>
                <select class="select mono" [(ngModel)]="rule.scoreMode" [disabled]="!editable">
                  <option value="ADD">ADD</option>
                  <option value="SET">SET</option>
                  <option value="MAXIMUM">MAXIMUM</option>
                </select>
              </div>
              <div>
                <label class="field-label">Reason Codes (vírgula)</label>
                <input
                  class="input mono"
                  [ngModel]="joinCsv(rule.reasonCodes)"
                  (ngModelChange)="rule.reasonCodes = splitCsv($event)"
                  [disabled]="!editable"
                  placeholder="HIGH_VALUE"
                />
              </div>
            </div>
          </section>

          <!-- Conditions -->
          <section class="drawer-section">
            <div class="section-label">CONDIÇÕES (SE...)</div>
            <ygg-condition-tree-builder
              [node]="rule.condition"
              (nodeChange)="rule.condition = $event"
              [readonly]="!editable"
              [fieldSuggestions]="fieldSuggestions"
            />
          </section>

          <!-- Effective Window & Custom Output -->
          <section class="drawer-section">
            <div class="section-label">VIGÊNCIA &amp; OUTPUT CUSTOMIZADO (OPCIONAL)</div>
            <div class="grid-2" style="gap: 10px; margin-bottom: 10px;">
              <div>
                <label class="field-label">Válida a partir de (ISO-8601)</label>
                <input class="input mono" [(ngModel)]="rule.validFrom" [disabled]="!editable" placeholder="2026-01-01T00:00:00Z" />
              </div>
              <div>
                <label class="field-label">Válida até (ISO-8601)</label>
                <input class="input mono" [(ngModel)]="rule.validUntil" [disabled]="!editable" placeholder="2026-12-31T23:59:59Z" />
              </div>
            </div>
            <div>
              <label class="field-label">Output JSON (metadados extras no retorno)</label>
              <textarea
                class="textarea mono"
                rows="3"
                [ngModel]="formatOutputJson(rule.output)"
                (ngModelChange)="updateOutputJson(rule, $event)"
                [disabled]="!editable"
                placeholder='{"action": "BLOCK_INSTANT"}'
                spellcheck="false"
                style="font-size: 12px;"
              ></textarea>
            </div>
          </section>
        </div>

        <footer class="drawer-footer">
          <span class="muted" style="font-size: 12px;">
            {{ editable ? 'Alterações aplicadas no rascunho. Clique em "Salvar" no topo para persistir.' : 'Revisão imutável (clone para Challenger para editar).' }}
          </span>
          <button type="button" class="btn btn-primary btn-sm" (click)="closeDrawer()">Concluir</button>
        </footer>
      </aside>
    }
  `,
  styles: [`
    .studio-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .search-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 10px;
      height: 34px;
      min-width: 240px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }
    .search-bare {
      border: none;
      background: transparent;
      color: var(--text-primary);
      font-size: 12.5px;
      outline: none;
      width: 100%;
    }
    .pill-strip {
      display: inline-flex;
      gap: 4px;
      flex-wrap: wrap;
    }
    .filter-pill {
      padding: 5px 10px;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .filter-pill-active {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent);
    }
    .bulk-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      margin-bottom: 10px;
      border-radius: var(--radius-sm);
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      flex-wrap: wrap;
    }
    .chip-rules-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .chip-rule-row {
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      cursor: pointer;
      transition: border-color 0.14s ease, box-shadow 0.14s ease, transform 0.14s ease;
    }
    .chip-rule-row:hover {
      border-color: var(--border-strong);
      box-shadow: var(--shadow-sm);
    }
    .chip-rule-selected {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px var(--accent-soft);
    }
    .chip-rule-disabled {
      opacity: 0.62;
    }
    .chip-row-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .dot-active { background: var(--success); box-shadow: 0 0 0 3px var(--success-bg); }
    .dot-shadow { background: var(--warning); box-shadow: 0 0 0 3px var(--warning-bg); }
    .dot-disabled { background: var(--text-secondary); opacity: 0.5; }
    .prio-tag {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 6px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
    }
    .rule-title-text {
      font-size: 13.5px;
      font-family: var(--font-display);
      color: var(--text-primary);
    }
    .score-pill {
      font-size: 11.5px;
      font-weight: 700;
      color: var(--text-secondary);
    }
    .icon-btn {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .icon-btn:hover {
      border-color: var(--border-subtle);
      background: var(--bg-surface-low);
      color: var(--text-primary);
    }
    .chips-expression {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
      font-size: 12px;
      padding-left: 16px;
    }
    .expr-kw {
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: var(--accent);
      margin-right: 2px;
    }
    .expr-logic {
      font-size: 10.5px;
      font-weight: 800;
      padding: 1px 6px;
      border-radius: 5px;
      background: var(--accent-soft);
      color: var(--accent);
    }
    .expr-field {
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      font-weight: 600;
      font-size: 11.5px;
    }
    .expr-op {
      font-size: 11px;
      font-weight: 700;
      color: var(--info);
    }
    .expr-val {
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--bg-surface-low);
      color: var(--accent);
      font-weight: 600;
      font-size: 11.5px;
    }
    .expr-paren {
      color: var(--text-secondary);
      font-weight: 700;
    }
    .expr-reasons {
      font-size: 11px;
      color: var(--text-secondary);
      margin-left: 4px;
    }
    .empty-rules-box {
      padding: 36px 16px;
      text-align: center;
      border-radius: 12px;
      border: 1px dashed var(--border-strong);
      background: var(--bg-surface-low);
      font-size: 13px;
    }

    /* Slide-over Drawer */
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(9, 14, 12, 0.45);
      backdrop-filter: blur(2px);
      z-index: 80;
    }
    .rule-drawer {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: min(640px, 95vw);
      background: var(--bg-surface);
      border-left: 1px solid var(--border-strong);
      box-shadow: -12px 0 36px rgba(0, 0, 0, 0.22);
      z-index: 85;
      display: flex;
      flex-direction: column;
      animation: yggDrawerSlideIn 0.18s ease-out;
    }
    @keyframes yggDrawerSlideIn {
      from { transform: translateX(28px); opacity: 0.7; }
      to { transform: translateX(0); opacity: 1; }
    }
    .drawer-header {
      padding: 16px 20px;
      border-bottom: 1px solid var(--border-subtle);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .drawer-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .section-label {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
    }
    .field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .drawer-footer {
      padding: 12px 20px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--bg-surface-low);
    }
  `],
})
export class RuleChipStudioComponent {
  @Input({ required: true }) rules: RuleDefinition[] = [];
  @Input() decisions: DecisionDefinition[] = [];
  @Input() fieldSuggestions: string[] = [];
  @Input() editable = false;
  @Output() rulesMutated = new EventEmitter<void>();

  readonly searchQuery = signal('');
  readonly decisionFilter = signal<'ALL' | 'DECLINE' | 'REVIEW' | 'CHALLENGE' | 'SHADOW'>('ALL');
  readonly editingRule = signal<RuleDefinition | null>(null);
  readonly selectedRuleIds = signal<Set<string>>(new Set());

  filteredRules(): RuleDefinition[] {
    const q = this.searchQuery().trim().toLowerCase();
    const filter = this.decisionFilter();
    return this.rules.filter((r) => {
      if (filter === 'SHADOW' && r.mode !== 'SHADOW') return false;
      if (filter !== 'ALL' && filter !== 'SHADOW' && r.decision !== filter) return false;
      if (!q) return true;
      const hay = `${r.id} ${r.name} ${r.decision ?? ''} ${r.reasonCodes.join(' ')} ${JSON.stringify(r.condition)}`.toLowerCase();
      return hay.includes(q);
    });
  }

  countByDecision(code: string): number {
    return this.rules.filter((r) => r.decision === code).length;
  }

  countByMode(mode: RuleMode): number {
    return this.rules.filter((r) => r.mode === mode).length;
  }

  openDrawer(rule: RuleDefinition): void {
    this.editingRule.set(rule);
  }

  closeDrawer(): void {
    this.editingRule.set(null);
  }

  toggleSelect(id: string): void {
    const next = new Set(this.selectedRuleIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedRuleIds.set(next);
  }

  clearSelection(): void {
    this.selectedRuleIds.set(new Set());
  }

  bulkSetMode(mode: RuleMode): void {
    const ids = this.selectedRuleIds();
    for (const r of this.rules) {
      if (ids.has(r.id)) r.mode = mode;
    }
    this.clearSelection();
    this.rulesMutated.emit();
  }

  bulkDelete(): void {
    const ids = this.selectedRuleIds();
    for (let i = this.rules.length - 1; i >= 0; i--) {
      if (ids.has(this.rules[i].id)) {
        if (this.editingRule() === this.rules[i]) this.editingRule.set(null);
        this.rules.splice(i, 1);
      }
    }
    this.clearSelection();
    this.rulesMutated.emit();
  }

  cycleMode(rule: RuleDefinition): void {
    rule.mode = rule.mode === 'ACTIVE' ? 'SHADOW' : (rule.mode === 'SHADOW' ? 'DISABLED' : 'ACTIVE');
    this.rulesMutated.emit();
  }

  sortByPriority(): void {
    this.rules.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    this.rulesMutated.emit();
  }

  addNewAndEdit(): void {
    const n = this.rules.length + 1;
    const created: RuleDefinition = {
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
      reasonCodes: [],
      output: {},
    };
    this.rules.unshift(created);
    this.editingRule.set(created);
    this.rulesMutated.emit();
  }

  addPreset(kind: 'HIGH_VALUE' | 'DENYLIST'): void {
    const n = this.rules.length + 1;
    const created: RuleDefinition =
      kind === 'HIGH_VALUE'
        ? {
            id: `R-ALTO-VALOR-${n}`,
            name: `PIX Alto Valor #${n}`,
            description: null,
            priority: 90,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 5000),
            score: 60,
            scoreMode: 'ADD',
            decision: 'REVIEW',
            reasonCodes: ['HIGH_VALUE'],
            output: {},
          }
        : {
            id: `R-DENYLIST-${n}`,
            name: `Chave em Lista Restritiva #${n}`,
            description: null,
            priority: 150,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: createDefaultConditionLeaf('payee.pixKey', 'IN_LIST', 'blocked_pix_keys'),
            score: 100,
            scoreMode: 'ADD',
            decision: 'DECLINE',
            reasonCodes: ['BLACKLIST_MATCH'],
            output: {},
          };
    this.rules.unshift(created);
    this.editingRule.set(created);
    this.rulesMutated.emit();
  }

  duplicate(source: RuleDefinition): void {
    const clone = JSON.parse(JSON.stringify(source)) as RuleDefinition;
    clone.id = `${source.id}-${this.rules.length + 1}`;
    clone.name = `${source.name} (Cópia)`;
    const idx = this.rules.indexOf(source);
    this.rules.splice(idx >= 0 ? idx + 1 : 0, 0, clone);
    this.editingRule.set(clone);
    this.rulesMutated.emit();
  }

  removeRule(target: RuleDefinition): void {
    const idx = this.rules.indexOf(target);
    if (idx >= 0) this.rules.splice(idx, 1);
    if (this.editingRule() === target) this.editingRule.set(null);
    this.rulesMutated.emit();
  }

  tokenizeCondition(node: ConditionNode | null | undefined, depth = 0): ChipToken[] {
    if (!node) return [{ kind: 'val', text: '(vazio)' }];
    if (node.type === 'CONDITION') {
      const rhs = node.valueField
        ? `${node.valueField}${node.valueFactor ? ' × ' + node.valueFactor : ''}`
        : (node.value === undefined || node.value === null ? '' : (typeof node.value === 'string' ? node.value : JSON.stringify(node.value)));
      const tokens: ChipToken[] = [
        { kind: 'field', text: node.field || '?' },
        { kind: 'op', text: this.shortOp(node.operator) },
      ];
      if (rhs !== '') tokens.push({ kind: 'val', text: rhs });
      return tokens;
    }

    const out: ChipToken[] = [];
    if (node.operator === 'NOT') out.push({ kind: 'kw', text: 'NÃO' });
    if (depth > 0 || node.operator === 'NOT') out.push({ kind: 'paren', text: '(' });
    const joinWord = node.operator === 'OR' ? 'OU' : 'E';
    node.children.forEach((child, i) => {
      if (i > 0) out.push({ kind: 'kw', text: joinWord });
      out.push(...this.tokenizeCondition(child, depth + 1));
    });
    if (depth > 0 || node.operator === 'NOT') out.push({ kind: 'paren', text: ')' });
    return out;
  }

  private shortOp(op: string): string {
    switch (op) {
      case 'GREATER_THAN_OR_EQUALS': return '≥';
      case 'GREATER_THAN': return '>';
      case 'LESS_THAN_OR_EQUALS': return '≤';
      case 'LESS_THAN': return '<';
      case 'EQUALS': return '=';
      case 'NOT_EQUALS': return '≠';
      default: return op;
    }
  }

  decisionBadgeClass(code: string | null): string {
    if (code === 'APPROVE' || code === 'ALLOW') return 'badge-champion';
    if (code === 'DECLINE' || code === 'BLOCK') return 'badge-danger';
    if (code === 'REVIEW') return 'badge-challenger';
    if (code === 'CHALLENGE') return 'badge-info';
    return 'badge-archived';
  }

  joinCsv(items: string[] | null | undefined): string {
    return (items ?? []).join(', ');
  }

  splitCsv(raw: string): string[] {
    return raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
  }

  formatOutputJson(output: Record<string, unknown> | null | undefined): string {
    if (!output || Object.keys(output).length === 0) return '';
    return JSON.stringify(output, null, 2);
  }

  updateOutputJson(rule: RuleDefinition, raw: string): void {
    const trimmed = raw.trim();
    if (!trimmed) {
      rule.output = {};
      return;
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        rule.output = parsed as Record<string, unknown>;
      }
    } catch {
      // ignore invalid mid-typing JSON
    }
  }
}
