import { Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EvaluationResult, RuleTrace } from '../../domain/evaluation.models';
import { DecisionDefinition } from '../../domain/metadata.models';
import { ModelRevision } from '../../domain/revision.models';
import { ConditionTraceTreeComponent } from './condition-trace-tree.component';
import { TranslatePipe } from './translate.pipe';

@Component({
  selector: 'ygg-living-decision-tree',
  standalone: true,
  imports: [CommonModule, ConditionTraceTreeComponent, TranslatePipe],
  template: `
    <div class="tree-canvas ygg-dot-grid">
      <!-- Top Status Pill -->
      <div class="row" style="justify-content: space-between; margin-bottom: 20px;">
        <div class="row" style="gap: 8px;">
          <span class="badge badge-champion">
            <span class="material-symbols-outlined" style="font-size: 14px;">park</span>
            Entrada &rarr; Profiling &rarr; Regras &rarr; Decisão
          </span>
          @if (revision) {
            <span class="mono muted" style="font-size: 12px;">
              {{ revision.key }} v{{ revision.version }} · {{ revision.rules.length }} regra(s) · {{ revision.decisions.length }} decisão(ões)
            </span>
          }
        </div>

        <div class="live-path-pill">
          <span class="live-dot"></span>
          <span>{{ (result ? 'tree.liveHighlighted' : 'tree.waiting') | t }}</span>
        </div>
      </div>

      <!-- LEVEL 1: RAIZ (Transacao Recebida) -->
      <div class="tree-level">
        <article class="tree-node node-root" [class.node-active]="!!result">
          <header class="node-head">
            <div class="row" style="gap: 8px;">
              <span class="badge badge-champion">{{ 'tree.root' | t }}</span>
              <h4>{{ 'tree.rootTitle' | t }}</h4>
            </div>
            <span class="mono" style="font-size: 12px; color: var(--success);">
              {{ result ? formatLatency(result.totalDurationMicros) : '—' }}
            </span>
          </header>

          @if (factHighlights().length > 0) {
            <div class="root-facts-grid">
              @for (item of factHighlights(); track item[0]) {
                <div class="root-fact-cell">
                  <span class="mono muted" style="font-size: 11px;">{{ item[0] }}</span>
                  <strong class="mono" style="font-size: 12px;">{{ item[1] }}</strong>
                </div>
              }
            </div>
          } @else {
            <div class="muted" style="font-size: 12px;">
              Execute uma simulação ao lado para destacar o caminho percorrido.
            </div>
          }
        </article>
      </div>

      <div class="tree-stem" [class.stem-active]="!!result"></div>

      <!-- LEVEL 2: TRONCO (Profiling Counters & Precedents) -->
      @if (derivedEntries().length > 0 || (revision && (revision.counters.length > 0 || revision.precedents.length > 0))) {
        <div class="tree-level">
          <article class="tree-node node-trunk" [class.node-active]="!!result">
            <header class="node-head">
              <div class="row" style="gap: 8px;">
                <span class="badge badge-info">{{ 'tree.trunk' | t }}</span>
                <h4>{{ 'tree.trunkTitle' | t }}</h4>
              </div>
              <span class="badge badge-champion">
                {{ derivedEntries().length > 0 ? derivedEntries().length + ' calculado(s)' : ((revision?.counters?.length ?? 0) + (revision?.precedents?.length ?? 0)) + ' definido(s)' }}
              </span>
            </header>

            @if (derivedEntries().length > 0) {
              <div class="root-facts-grid">
                @for (item of derivedEntries(); track item[0]) {
                  <div class="root-fact-cell">
                    <span class="mono muted" style="font-size: 11px;">{{ item[0] }}</span>
                    <strong class="mono" style="font-size: 12px; color: var(--accent);">{{ item[1] }}</strong>
                  </div>
                }
              </div>
            } @else {
              <div class="muted mono" style="font-size: 11.5px;">
                Counters &amp; Precedents coalescidos em lote único (findBatch em RAM).
              </div>
            }
          </article>
        </div>

        <div class="tree-stem" [class.stem-active]="!!result"></div>
      }

      <!-- LEVEL 3: GALHOS (Regras & Condicoes) -->
      <div class="branches-grid">
        @if (result && result.ruleTraces.length > 0) {
          @for (trace of result.ruleTraces; track trace.ruleId) {
            <article
              class="tree-node branch-node"
              [class.node-active]="trace.matched && trace.mode !== 'SHADOW'"
              [class.node-shadow]="trace.matched && trace.mode === 'SHADOW'"
              [class.node-recessed]="!trace.matched"
              [class.node-selected]="selectedTrace()?.ruleId === trace.ruleId"
              (click)="selectTrace(trace)"
            >
              <header class="node-head">
                <div class="row" style="gap: 6px;">
                  <span class="badge" [class.badge-champion]="trace.matched" [class.badge-archived]="!trace.matched">
                    {{ 'tree.branch' | t }}
                  </span>
                  <h4>{{ trace.ruleName }}</h4>
                </div>
                <span
                  class="badge"
                  [class.badge-champion]="trace.matched && trace.mode !== 'SHADOW'"
                  [class.badge-challenger]="trace.matched && trace.mode === 'SHADOW'"
                  [class.badge-archived]="!trace.matched"
                >
                  {{ traceStatusLabel(trace) }}
                </span>
              </header>

              <div class="expr-box mono">
                {{ summarizeTrace(trace) }}
              </div>

              <div class="row" style="justify-content: space-between; font-size: 12px;">
                <span class="mono" [style.color]="trace.matched ? 'var(--success)' : 'var(--text-secondary)'">
                  {{ trace.ruleId }} · prioridade {{ trace.priority }}
                </span>
                <span class="mono muted">{{ formatLatency(trace.durationMicros) }}</span>
              </div>
            </article>
          }
        } @else if (revision && revision.rules.length > 0) {
          @for (rule of revision.rules; track rule.id) {
            <article class="tree-node branch-node node-recessed">
              <header class="node-head">
                <div class="row" style="gap: 6px;">
                  <span class="badge badge-archived">{{ 'tree.branch' | t }}</span>
                  <h4>{{ rule.name }}</h4>
                </div>
                <span class="badge badge-info">{{ rule.mode }}</span>
              </header>
              <div class="expr-box mono">
                {{ rule.id }} &rarr; {{ rule.decision ?? 'SCORE' }} ({{ rule.score }})
              </div>
              <div class="row" style="justify-content: space-between; font-size: 12px;">
                <span class="muted">Prioridade {{ rule.priority }}</span>
                <span class="mono muted">Aguardando evento</span>
              </div>
            </article>
          }
        } @else {
          <div class="card muted" style="grid-column: 1 / -1; text-align: center;">
            Nenhuma regra cadastrada nesta revisão ainda.
          </div>
        }
      </div>

      <div class="tree-stem" [class.stem-active]="!!result"></div>

      <!-- LEVEL 4: FRUTOS (Decisoes Finais) -->
      <div class="fruits-grid">
        @for (fruit of fruits(); track fruit.code) {
          <article
            class="tree-node fruit-node"
            [class.fruit-hit-approve]="isFruitHit(fruit.code) && isApproveCode(fruit.code)"
            [class.fruit-hit-warn]="isFruitHit(fruit.code) && isWarnCode(fruit.code)"
            [class.fruit-hit-decline]="isFruitHit(fruit.code) && isDeclineCode(fruit.code)"
            [class.node-recessed]="!isFruitHit(fruit.code)"
          >
            <header class="node-head">
              <div class="row" style="gap: 6px;">
                <span
                  class="material-symbols-outlined"
                  [style.color]="fruitIconColor(fruit.code)"
                  aria-hidden="true"
                >
                  {{ fruitIcon(fruit.code) }}
                </span>
                <h4>{{ fruit.label }}</h4>
              </div>
              @if (isFruitHit(fruit.code)) {
                <span class="badge" [ngClass]="fruitBadgeClass(fruit.code)">{{ 'tree.hit' | t }}</span>
              } @else {
                <span class="badge badge-archived">{{ fruit.code }}</span>
              }
            </header>
            <div class="mono muted" style="font-size: 12px;">
              @if (isFruitHit(fruit.code) && result) {
                score: {{ result.score | number:'1.0-2' }} · {{ result.reasonCodes.length > 0 ? result.reasonCodes.join(', ') : 'FLUXO_PADRAO' }}
              } @else {
                severidade: {{ fruit.severity }}
              }
            </div>
          </article>
        }
      </div>

      <!-- Clicked Branch Inspector -->
      @if (selectedTrace(); as trace) {
        <div class="inspector-drawer">
          <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
            <div class="row" style="gap: 8px;">
              <span class="badge badge-info">Detalhes da Regra</span>
              <strong>{{ trace.ruleName }}</strong>
              <span class="mono muted">({{ trace.ruleId }})</span>
            </div>
            <button class="btn btn-xs" type="button" (click)="selectedTrace.set(null)">Fechar</button>
          </div>
          @if (trace.conditionTrace) {
            <ygg-condition-trace-tree [trace]="trace.conditionTrace" />
          } @else {
            <div class="muted" style="font-size: 12.5px;">
              {{ trace.skipped ? 'Regra pulada (fora da vigência ou desativada).' : 'Sem árvore de condição detalhada (use TraceLevel.FULL).' }}
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .tree-canvas {
      border-radius: var(--radius);
      border: 1px solid var(--border-subtle);
      padding: 20px;
      overflow-x: auto;
    }
    .live-path-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 12px;
      border-radius: 9999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      font-weight: 600;
      box-shadow: var(--shadow-sm);
    }
    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--success);
    }
    .tree-level {
      display: flex;
      justify-content: center;
    }
    .tree-stem {
      width: 2px;
      height: 28px;
      margin: 0 auto;
      background: var(--border-subtle);
      border-radius: 2px;
    }
    .stem-active {
      width: 3px;
      background: var(--success);
    }
    .tree-node {
      border-radius: var(--radius);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      padding: 14px 16px;
      box-shadow: var(--shadow-sm);
      transition: border-color 120ms ease-out, transform 120ms ease-out, box-shadow 120ms ease-out;
    }
    .node-root,
    .node-trunk {
      width: min(460px, 100%);
    }
    .node-active {
      border: 2px solid var(--success);
      background: var(--bg-surface);
    }
    .node-shadow {
      border: 2px solid var(--warning);
      background: var(--bg-surface);
    }
    .node-recessed {
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      box-shadow: none;
    }
    .branch-node {
      cursor: pointer;
    }
    .branch-node:hover {
      border-color: var(--accent);
      transform: translateY(-1px);
    }
    .node-selected {
      box-shadow: 0 0 0 3px rgba(15, 81, 50, 0.18);
    }
    .node-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .node-head h4 {
      margin: 0;
      font-size: 14.5px;
      font-weight: 600;
    }
    .root-facts-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      background: var(--bg-surface-low);
      border-radius: var(--radius-sm);
      padding: 8px 10px;
    }
    .root-fact-cell {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .branches-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 14px;
    }
    .expr-box {
      padding: 6px 10px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      margin-bottom: 8px;
      word-break: break-word;
    }
    .node-recessed .expr-box {
      background: var(--bg-surface);
    }
    .fruits-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
    }
    .fruit-hit-approve {
      border: 2px solid var(--success);
      background: var(--bg-surface);
    }
    .fruit-hit-warn {
      border: 2px solid var(--warning);
      background: var(--bg-surface);
    }
    .fruit-hit-decline {
      border: 2px solid var(--danger);
      background: var(--bg-surface);
    }
    .inspector-drawer {
      margin-top: 18px;
      padding: 14px 16px;
      border-radius: var(--radius);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-card);
    }
  `],
})
export class LivingDecisionTreeComponent {
  @Input() revision: ModelRevision | null = null;
  @Input() result: EvaluationResult | null = null;
  @Input() inputFacts: Record<string, unknown> | null = null;

  readonly selectedTrace = signal<RuleTrace | null>(null);

  selectTrace(trace: RuleTrace): void {
    this.selectedTrace.set(this.selectedTrace()?.ruleId === trace.ruleId ? null : trace);
  }

  factHighlights(): [string, string][] {
    if (!this.inputFacts) return [];
    const pairs: [string, string][] = [];
    for (const [key, value] of Object.entries(this.inputFacts)) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        for (const [subKey, subVal] of Object.entries(value as Record<string, unknown>)) {
          pairs.push([`${key}.${subKey}`, String(subVal ?? 'null')]);
          if (pairs.length >= 6) return pairs;
        }
      } else {
        pairs.push([key, String(value ?? 'null')]);
      }
      if (pairs.length >= 6) break;
    }
    return pairs;
  }

  derivedEntries(): [string, string][] {
    const map = this.result?.derivedAttributes;
    if (!map) return [];
    return Object.entries(map).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v ?? 'null')]);
  }

  fruits(): DecisionDefinition[] {
    if (this.revision && this.revision.decisions.length > 0) {
      return this.revision.decisions;
    }
    return [
      { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#B91C1C' },
      { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#B45309' },
      { code: 'CHALLENGE', label: 'Desafio 3DS', severity: 50, color: '#B45309' },
      { code: 'APPROVE', label: 'Liberar', severity: 10, color: '#047857' },
    ];
  }

  isFruitHit(code: string): boolean {
    return Boolean(this.result && this.result.decision === code);
  }

  isApproveCode(code: string): boolean {
    return code === 'APPROVE' || code === 'ALLOW' || code === 'LIBERAR';
  }

  isDeclineCode(code: string): boolean {
    return code === 'DECLINE' || code === 'BLOCK' || code === 'DENY' || code === 'BLOQUEAR';
  }

  isWarnCode(code: string): boolean {
    return !this.isApproveCode(code) && !this.isDeclineCode(code);
  }

  fruitIcon(code: string): string {
    if (this.isDeclineCode(code)) return 'block';
    if (this.isApproveCode(code)) return 'verified_user';
    return 'gpp_maybe';
  }

  fruitIconColor(code: string): string {
    if (this.isDeclineCode(code)) return 'var(--danger)';
    if (this.isApproveCode(code)) return 'var(--success)';
    return 'var(--warning)';
  }

  fruitBadgeClass(code: string): string {
    if (this.isDeclineCode(code)) return 'badge-danger';
    if (this.isApproveCode(code)) return 'badge-champion';
    return 'badge-challenger';
  }

  traceStatusLabel(trace: RuleTrace): string {
    if (trace.skipped) return 'Ignorado';
    if (trace.matched && trace.mode === 'SHADOW') return 'SHADOW';
    return trace.matched ? 'SIM' : 'NÃO';
  }

  summarizeTrace(trace: RuleTrace): string {
    const ct = trace.conditionTrace;
    if (!ct) return trace.skipped ? 'Ignorado (modo/vigência)' : trace.ruleId;
    if (ct.type === 'CONDITION') {
      return `${ct.field} ${ct.operator} ${ct.expectedValue ?? ''} (atual: ${ct.actualValue ?? 'null'})`;
    }
    if (ct.children.length > 0) {
      const first = ct.children[0];
      if (first.type === 'CONDITION') {
        return `${ct.operator}: ${first.field} ${first.operator} ${first.expectedValue ?? ''} (+${ct.children.length - 1})`;
      }
      return `${ct.operator} (${ct.children.length} condições)`;
    }
    return trace.ruleName;
  }

  formatLatency(micros: number): string {
    if (micros >= 1000) {
      return `${(micros / 1000).toFixed(2)} ms`;
    }
    return `${micros} µs`;
  }
}
