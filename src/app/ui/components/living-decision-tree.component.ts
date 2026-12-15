import { AfterViewInit, Component, ElementRef, HostListener, Input, OnChanges, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EvaluationResult, RuleTrace } from '../../domain/evaluation.models';
import { DecisionDefinition } from '../../domain/metadata.models';
import { ModelRevision } from '../../domain/revision.models';
import { ConditionTraceTreeComponent } from './condition-trace-tree.component';
import { TranslatePipe } from './translate.pipe';

interface DisplayRuleNode {
  id: string;
  name: string;
  priority: number;
  mode: string;
  matched: boolean;
  skipped: boolean;
  shadow: boolean;
  summary: string;
  latencyLabel: string;
  statusLabel: string;
  trace: RuleTrace | null;
}

@Component({
  selector: 'ygg-living-decision-tree',
  standalone: true,
  imports: [CommonModule, ConditionTraceTreeComponent, TranslatePipe],
  template: `
    <div class="tree-shell">
      <ng-container *ngTemplateOutlet="treeCanvasTpl; context: { inModal: false }" />
    </div>

    <!-- Fullscreen Modal View -->
    @if (expandedModal()) {
      <div class="tree-modal-backdrop" (click)="closeModal()">
        <div class="tree-modal-dialog" (click)="$event.stopPropagation()">
          <ng-container *ngTemplateOutlet="treeCanvasTpl; context: { inModal: true }" />
        </div>
      </div>
    }

    <!-- Reusable Interactive Decision Flow Template -->
    <ng-template #treeCanvasTpl let-inModal="inModal">
      <div class="tree-canvas ygg-dot-grid" [class.tree-canvas-modal]="inModal">
        <!-- Top Toolbar -->
        <div class="tree-toolbar">
          <div class="row" style="gap: 8px; flex-wrap: wrap;">
            <span class="badge badge-champion">
              <span class="material-symbols-outlined" style="font-size: 14px;">account_tree</span>
              Fluxo de Decisão
            </span>
            @if (revision) {
              <span class="mono muted" style="font-size: 12px;">
                {{ revision.key }} v{{ revision.version }} · {{ totalRuleCount() }} regra(s) · {{ fruits().length }} decisão(ões)
              </span>
            }
          </div>

          <div class="row" style="gap: 8px; flex-wrap: wrap;">
            @if (result && matchedRuleCount() > 0 && totalRuleCount() > 1) {
              <button
                type="button"
                class="tree-tool-btn"
                [class.tree-tool-btn-active]="onlyMatched()"
                (click)="toggleOnlyMatched()"
                title="Alternar entre todas as regras e apenas o caminho disparado"
              >
                <span class="material-symbols-outlined" style="font-size: 15px;">filter_alt</span>
                <span>{{ onlyMatched() ? 'Mostrando disparadas (' + matchedRuleCount() + ')' : 'Apenas disparadas (' + matchedRuleCount() + ')' }}</span>
              </button>
            }

            @if (inModal) {
              <div class="zoom-group">
                <button type="button" class="tree-tool-btn" (click)="adjustZoom(-0.15)" [disabled]="zoom() <= 0.6" title="Diminuir zoom">
                  <span class="material-symbols-outlined" style="font-size: 15px;">remove</span>
                </button>
                <span class="mono zoom-label">{{ (zoom() * 100) | number:'1.0-0' }}%</span>
                <button type="button" class="tree-tool-btn" (click)="adjustZoom(0.15)" [disabled]="zoom() >= 1.35" title="Aumentar zoom">
                  <span class="material-symbols-outlined" style="font-size: 15px;">add</span>
                </button>
                <button type="button" class="tree-tool-btn" (click)="zoom.set(1)" title="Resetar zoom">100%</button>
              </div>
            }

            <div class="live-path-pill">
              <span class="live-dot" [class.live-dot-idle]="!result"></span>
              <span>{{ (result ? 'tree.liveHighlighted' : 'tree.waiting') | t }}</span>
            </div>

            @if (!inModal) {
              <button
                type="button"
                class="tree-tool-btn"
                (click)="openModal()"
                title="Expandir fluxo em tela cheia"
              >
                <span class="material-symbols-outlined" style="font-size: 16px;">open_in_full</span>
                <span>Expandir</span>
              </button>
            } @else {
              <button
                type="button"
                class="tree-tool-btn tree-tool-btn-close"
                (click)="closeModal()"
                title="Fechar visualização expandida (Esc)"
              >
                <span class="material-symbols-outlined" style="font-size: 16px;">close</span>
                <span>Fechar</span>
              </button>
            }
          </div>
        </div>

        <!-- Horizontal Scroll Helper Bar (when multiple rules overflow horizontally) -->
        @if (displayedRules().length > 3) {
          <div class="scroll-hint-bar">
            <span class="muted" style="font-size: 11.5px;">
              <span class="material-symbols-outlined" style="font-size: 14px; vertical-align: -2px;">swipe</span>
              Deslize lateralmente para percorrer as {{ displayedRules().length }} regras em ordem de prioridade · Clique em uma regra para inspecionar as condições
            </span>
            <div class="row" style="gap: 4px;">
              <button type="button" class="scroll-nav-btn" (click)="scrollStage(inModal, -320)" aria-label="Rolar para esquerda">
                <span class="material-symbols-outlined" style="font-size: 16px;">chevron_left</span>
              </button>
              <button type="button" class="scroll-nav-btn" (click)="scrollStage(inModal, 320)" aria-label="Rolar para direita">
                <span class="material-symbols-outlined" style="font-size: 16px;">chevron_right</span>
              </button>
            </div>
          </div>
        }

        <!-- Horizontally Scrollable Organic Flow Stage -->
        <div
          class="flow-viewport"
          [class.flow-viewport-modal]="inModal"
          #viewportEl
        >
          <div
            class="flow-stage"
            [style.width.px]="stageWidth()"
            [style.zoom]="inModal ? zoom() : 1"
          >
            <!-- LEVEL 1: ENTRADA (Root Event) -->
            <div class="stage-row">
              <article class="flow-node node-root" [class.node-active]="!!result">
                <header class="node-head">
                  <div class="row" style="gap: 8px;">
                    <span class="node-kicker">ENTRADA · EVENTO</span>
                    <h4>{{ 'tree.rootTitle' | t }}</h4>
                  </div>
                  <span class="mono latency-accent">
                    {{ result ? formatLatency(result.totalDurationMicros) : '—' }}
                  </span>
                </header>

                @if (factHighlights().length > 0) {
                  <div class="root-facts-grid">
                    @for (item of factHighlights(); track item[0]) {
                      <div class="root-fact-cell">
                        <span class="mono muted" style="font-size: 10.5px;">{{ item[0] }}</span>
                        <strong class="mono" style="font-size: 12px;">{{ item[1] }}</strong>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="muted" style="font-size: 12px;">
                    Execute uma simulação ao lado para ver o evento percorrer as regras em tempo real.
                  </div>
                }
              </article>
            </div>

            <!-- LEVEL 2 (Optional): PROFILING EM RAM -->
            @if (hasProfilingLevel()) {
              <svg
                class="flow-wires"
                [attr.width]="stageWidth()"
                height="44"
                [attr.viewBox]="'0 0 ' + stageWidth() + ' 44'"
                aria-hidden="true"
              >
                <path
                  [attr.d]="'M ' + stageCenterX() + ' 0 L ' + stageCenterX() + ' 44'"
                  class="wire"
                  [class.wire-active]="!!result"
                  [class.wire-flow]="!!result"
                />
              </svg>

              <div class="stage-row">
                <article class="flow-node node-trunk" [class.node-active]="!!result">
                  <header class="node-head">
                    <div class="row" style="gap: 8px;">
                      <span class="node-kicker">PROFILING · RAM</span>
                      <h4>{{ 'tree.trunkTitle' | t }}</h4>
                    </div>
                    <span class="badge badge-champion mono">
                      {{ derivedEntries().length > 0 ? derivedEntries().length + ' calculado(s)' : ((revision?.counters?.length ?? 0) + (revision?.precedents?.length ?? 0)) + ' definido(s)' }}
                    </span>
                  </header>

                  @if (derivedEntries().length > 0) {
                    <div class="root-facts-grid">
                      @for (item of derivedEntries(); track item[0]) {
                        <div class="root-fact-cell">
                          <span class="mono muted" style="font-size: 10.5px;">{{ item[0] }}</span>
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
            }

            <!-- SVG FAN-OUT WIRES: Entrada/Profiling -> Each Rule (Horizontal Row) -->
            @if (displayedRules().length > 0) {
              <svg
                class="flow-wires"
                [attr.width]="stageWidth()"
                height="56"
                [attr.viewBox]="'0 0 ' + stageWidth() + ' 56'"
                aria-hidden="true"
              >
                <!-- Draw inactive wires first so glowing active wires render cleanly on top -->
                @for (rule of displayedRules(); track rule.id; let i = $index) {
                  @if (!rule.matched) {
                    <path [attr.d]="fanOutPath(i)" class="wire" />
                  }
                }
                @for (rule of displayedRules(); track rule.id; let i = $index) {
                  @if (rule.matched) {
                    <path
                      [attr.d]="fanOutPath(i)"
                      class="wire wire-flow"
                      [class.wire-active]="!rule.shadow"
                      [class.wire-warn]="rule.shadow"
                    />
                  }
                }
              </svg>

              <!-- LEVEL 3: REGRAS (Single Horizontal Tier, Priority Left-to-Right) -->
              <div class="stage-row rules-row">
                @for (rule of displayedRules(); track rule.id; let i = $index) {
                  <article
                    class="flow-node rule-node"
                    [class.node-active]="rule.matched && !rule.shadow"
                    [class.node-shadow]="rule.matched && rule.shadow"
                    [class.node-dim]="!!result && !rule.matched"
                    [class.node-selected]="selectedTrace()?.ruleId === rule.id"
                    (click)="rule.trace && selectTrace(rule.trace)"
                  >
                    <header class="rule-head">
                      <span class="node-kicker">REGRA #{{ i + 1 }} · P{{ rule.priority }}</span>
                      <span
                        class="rule-verdict mono"
                        [class.verdict-hit]="rule.matched && !rule.shadow"
                        [class.verdict-shadow]="rule.matched && rule.shadow"
                        [class.verdict-miss]="!rule.matched"
                      >
                        {{ rule.statusLabel }}
                      </span>
                    </header>

                    <h4 class="rule-title" [title]="rule.name">{{ rule.name }}</h4>

                    <div class="expr-box mono" [title]="rule.summary">
                      {{ rule.summary }}
                    </div>

                    <footer class="rule-foot mono">
                      <span [class.text-hit]="rule.matched && !rule.shadow" class="rule-id-ellipsis" [title]="rule.id">
                        {{ rule.id }}
                      </span>
                      <span class="muted">{{ rule.latencyLabel }}</span>
                    </footer>
                  </article>
                }
              </div>
            } @else {
              <svg
                class="flow-wires"
                [attr.width]="stageWidth()"
                height="44"
                [attr.viewBox]="'0 0 ' + stageWidth() + ' 44'"
                aria-hidden="true"
              >
                <path [attr.d]="'M ' + stageCenterX() + ' 0 L ' + stageCenterX() + ' 44'" class="wire" />
              </svg>
              <div class="stage-row">
                <div class="flow-node node-dim" style="text-align: center; width: 360px;">
                  <span class="muted" style="font-size: 12.5px;">Nenhuma regra cadastrada nesta revisão ainda.</span>
                </div>
              </div>
            }

            <!-- SVG CONVERGENCE WIRES: Rules -> Final Decisions -->
            <svg
              class="flow-wires"
              [attr.width]="stageWidth()"
              height="64"
              [attr.viewBox]="'0 0 ' + stageWidth() + ' 64'"
              aria-hidden="true"
            >
              <!-- Subtle guide curves from unmatched rules down to the decision bus -->
              @for (rule of displayedRules(); track rule.id; let i = $index) {
                @if (!rule.matched) {
                  <path [attr.d]="ruleToDecisionPath(i, fallbackFruitIndex(i))" class="wire wire-subtle" />
                }
              }

              <!-- When no rule matched on a live run, animate the fallback path directly to the winning decision -->
              @if (result && matchedRuleCount() === 0 && winningFruitIndex() >= 0) {
                <path
                  [attr.d]="centerToDecisionPath(winningFruitIndex())"
                  class="wire wire-flow"
                  [ngClass]="decisionWireClass(result.decision)"
                />
              }

              <!-- Glowing animated curves from every matched rule directly into the winning decision -->
              @if (result && winningFruitIndex() >= 0) {
                @for (rule of displayedRules(); track rule.id; let i = $index) {
                  @if (rule.matched) {
                    <path
                      [attr.d]="ruleToDecisionPath(i, winningFruitIndex())"
                      class="wire wire-flow"
                      [ngClass]="rule.shadow ? 'wire-warn' : decisionWireClass(result.decision)"
                    />
                  }
                }
              }
            </svg>

            <!-- LEVEL 4: DECISÕES FINAIS (Single Clean Horizontal Row) -->
            <div class="stage-row fruits-row">
              @for (fruit of fruits(); track fruit.code) {
                <article
                  class="flow-node fruit-node"
                  [class.fruit-hit-approve]="isFruitHit(fruit.code) && isApproveCode(fruit.code)"
                  [class.fruit-hit-warn]="isFruitHit(fruit.code) && isWarnCode(fruit.code)"
                  [class.fruit-hit-decline]="isFruitHit(fruit.code) && isDeclineCode(fruit.code)"
                  [class.node-dim]="!isFruitHit(fruit.code)"
                >
                  <div class="fruit-top">
                    <span class="material-symbols-outlined fruit-icon" [style.color]="fruitIconColor(fruit.code)" aria-hidden="true">
                      {{ fruitIcon(fruit.code) }}
                    </span>
                    <span class="fruit-code mono">{{ fruit.code }}</span>
                  </div>
                  <div class="fruit-label">{{ fruit.label }}</div>
                  <div class="fruit-meta mono">
                    @if (isFruitHit(fruit.code) && result) {
                      Score {{ result.score | number:'1.0-2' }} · Atingido
                    } @else {
                      severidade {{ fruit.severity }}
                    }
                  </div>
                </article>
              }
            </div>
          </div>
        </div>

        <!-- Bottom Verdict Strip (Matches Home Interactive Flow Footer) -->
        @if (result) {
          <div class="verdict-footer">
            <span class="verdict-pill mono" [ngClass]="verdictPillClass(result.decision)">
              {{ result.decision }} · Score {{ result.score | number:'1.0-2' }}
            </span>
            <span class="mono muted verdict-reasons">
              {{ result.reasonCodes.length > 0 ? result.reasonCodes.join(' + ') : 'FLUXO_PADRAO' }}
            </span>
          </div>
        }

        <!-- Clicked Rule Condition Inspector -->
        @if (selectedTrace(); as trace) {
          <div class="inspector-drawer">
            <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
              <div class="row" style="gap: 8px; flex-wrap: wrap;">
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
    </ng-template>
  `,
  styles: [`
    .tree-canvas {
      border-radius: var(--radius-lg);
      border: 1px solid var(--border-subtle);
      padding: 18px 20px;
      background-color: var(--bg-canvas);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .tree-canvas-modal {
      height: 100%;
      max-height: 92vh;
      overflow: hidden;
      border-color: var(--border-strong);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
    }
    .tree-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: rgba(5, 10, 8, 0.78);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: yggFadeIn 140ms ease-out;
    }
    .tree-modal-dialog {
      width: min(96vw, 1540px);
      max-height: 92vh;
      display: flex;
      flex-direction: column;
    }
    @keyframes yggFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .tree-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .tree-tool-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 120ms ease-out;
    }
    .tree-tool-btn:hover:not(:disabled) {
      border-color: var(--accent);
      color: var(--text-primary);
    }
    .tree-tool-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .tree-tool-btn-active {
      border-color: var(--success);
      color: var(--success);
      background: var(--success-bg);
    }
    .tree-tool-btn-close {
      border-color: var(--border-strong);
      color: var(--text-primary);
    }
    .zoom-group {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .zoom-label {
      font-size: 11.5px;
      min-width: 40px;
      text-align: center;
      color: var(--text-secondary);
    }
    .live-path-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 4px 11px;
      border-radius: 9999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 11.5px;
      font-weight: 600;
    }
    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--success);
      box-shadow: 0 0 8px var(--success);
    }
    .live-dot-idle {
      background: var(--text-secondary);
      box-shadow: none;
    }

    .scroll-hint-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 6px 10px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .scroll-nav-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 6px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      cursor: pointer;
    }
    .scroll-nav-btn:hover {
      border-color: var(--accent);
    }

    .flow-viewport {
      width: 100%;
      overflow-x: auto;
      overflow-y: visible;
      padding: 6px 4px 10px;
      scroll-behavior: smooth;
    }
    .flow-viewport-modal {
      flex: 1 1 auto;
      overflow: auto;
      padding: 14px 8px 18px;
    }
    .flow-stage {
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .stage-row {
      width: 100%;
      display: flex;
      justify-content: center;
      align-items: stretch;
    }
    .rules-row {
      gap: 16px;
    }
    .fruits-row {
      gap: 16px;
    }

    /* Animated SVG Bezier Wires (matching Home Interactive Flow) */
    .flow-wires {
      display: block;
      overflow: visible;
      pointer-events: none;
    }
    .wire {
      fill: none;
      stroke: var(--border-strong);
      stroke-width: 1.75;
      stroke-dasharray: 5 5;
      stroke-linecap: round;
      opacity: 0.55;
      transition: stroke 180ms ease, opacity 180ms ease;
    }
    .wire-subtle {
      opacity: 0.28;
    }
    .wire-active {
      stroke: var(--success);
      stroke-width: 2.75;
      stroke-dasharray: 10 5;
      opacity: 1;
      filter: drop-shadow(0 0 4px rgba(16, 185, 129, 0.35));
    }
    .wire-warn {
      stroke: var(--warning);
      stroke-width: 2.75;
      stroke-dasharray: 10 5;
      opacity: 1;
      filter: drop-shadow(0 0 4px rgba(245, 158, 11, 0.35));
    }
    .wire-danger {
      stroke: var(--danger);
      stroke-width: 2.75;
      stroke-dasharray: 10 5;
      opacity: 1;
      filter: drop-shadow(0 0 4px rgba(239, 68, 68, 0.38));
    }
    .wire-flow {
      animation: yggLiveFlowPulse 1.05s linear infinite;
    }
    @keyframes yggLiveFlowPulse {
      to { stroke-dashoffset: -30; }
    }

    /* Nodes */
    .flow-node {
      border-radius: 12px;
      background: var(--bg-surface);
      border: 1.5px solid var(--border-subtle);
      padding: 12px 14px;
      box-shadow: var(--shadow-sm);
      transition: border-color 140ms ease, transform 140ms ease, opacity 140ms ease, box-shadow 140ms ease;
    }
    .node-root,
    .node-trunk {
      width: min(470px, 100%);
    }
    .node-active {
      border: 2px solid var(--success);
      box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.16), var(--shadow-sm);
    }
    .node-shadow {
      border: 2px solid var(--warning);
      box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.16), var(--shadow-sm);
    }
    .node-dim {
      background: var(--bg-surface-low);
      border-color: var(--border-subtle);
      opacity: 0.62;
      box-shadow: none;
    }
    .rule-node {
      flex: 0 0 228px;
      width: 228px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      cursor: pointer;
    }
    .rule-node:hover {
      opacity: 1;
      border-color: var(--accent);
      transform: translateY(-2px);
    }
    .node-selected {
      opacity: 1;
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.24);
    }

    .node-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .node-head h4 {
      margin: 0;
      font-size: 13.5px;
      font-weight: 600;
    }
    .node-kicker {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
      text-transform: uppercase;
    }
    .latency-accent {
      font-size: 12px;
      font-weight: 700;
      color: var(--success);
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

    .rule-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .rule-verdict {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .verdict-hit {
      color: var(--success);
    }
    .verdict-shadow {
      color: var(--warning);
    }
    .verdict-miss {
      color: var(--text-secondary);
    }
    .rule-title {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .expr-box {
      padding: 6px 8px;
      border-radius: 6px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      font-size: 11px;
      line-height: 1.35;
      color: var(--text-primary);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
      margin-top: auto;
    }
    .node-dim .expr-box {
      background: var(--bg-surface);
    }
    .rule-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10.5px;
      color: var(--text-secondary);
    }
    .rule-id-ellipsis {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 145px;
    }
    .text-hit {
      color: var(--success);
      font-weight: 600;
    }

    /* Final Decision Nodes (matching Home Interactive Flow Fruits) */
    .fruit-node {
      flex: 0 0 184px;
      width: 184px;
      text-align: center;
      padding: 12px 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .fruit-top {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .fruit-icon {
      font-size: 17px;
    }
    .fruit-code {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .fruit-label {
      font-size: 12px;
      color: var(--text-secondary);
      font-weight: 500;
    }
    .fruit-meta {
      font-size: 10.5px;
      color: var(--text-secondary);
      margin-top: 2px;
    }
    .fruit-hit-approve {
      border: 2px solid var(--success);
      background: var(--success-bg);
      opacity: 1;
      box-shadow: 0 0 16px rgba(16, 185, 129, 0.16);
    }
    .fruit-hit-approve .fruit-code,
    .fruit-hit-approve .fruit-meta {
      color: var(--on-success-bg);
    }
    .fruit-hit-warn {
      border: 2px solid var(--warning);
      background: var(--warning-bg);
      opacity: 1;
      box-shadow: 0 0 16px rgba(245, 158, 11, 0.16);
    }
    .fruit-hit-warn .fruit-code,
    .fruit-hit-warn .fruit-meta {
      color: var(--on-warning-bg);
    }
    .fruit-hit-decline {
      border: 2px solid var(--danger);
      background: var(--danger-bg);
      opacity: 1;
      box-shadow: 0 0 18px rgba(239, 68, 68, 0.2);
    }
    .fruit-hit-decline .fruit-code,
    .fruit-hit-decline .fruit-meta {
      color: var(--on-danger-bg);
    }

    .verdict-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      padding-top: 10px;
      border-top: 1px solid var(--border-subtle);
    }
    .verdict-pill {
      display: inline-flex;
      align-items: center;
      padding: 4px 11px;
      border-radius: 9999px;
      font-size: 11.5px;
      font-weight: 700;
      border: 1px solid transparent;
    }
    .verdict-pill-approve {
      background: var(--success-bg);
      color: var(--on-success-bg);
      border-color: var(--success);
    }
    .verdict-pill-warn {
      background: var(--warning-bg);
      color: var(--on-warning-bg);
      border-color: var(--warning);
    }
    .verdict-pill-decline {
      background: var(--danger-bg);
      color: var(--on-danger-bg);
      border-color: var(--danger);
    }
    .verdict-reasons {
      font-size: 11.5px;
      letter-spacing: 0.04em;
    }

    .inspector-drawer {
      margin-top: 4px;
      padding: 14px 16px;
      border-radius: var(--radius);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-card);
    }
  `],
})
export class LivingDecisionTreeComponent implements AfterViewInit, OnChanges {
  private static readonly RULE_WIDTH = 228;
  private static readonly RULE_GAP = 16;
  private static readonly FRUIT_WIDTH = 184;
  private static readonly FRUIT_GAP = 16;
  private static readonly MIN_STAGE_WIDTH = 660;

  @Input() revision: ModelRevision | null = null;
  @Input() result: EvaluationResult | null = null;
  @Input() inputFacts: Record<string, unknown> | null = null;

  @ViewChild('viewportEl') viewportEl?: ElementRef<HTMLDivElement>;

  readonly selectedTrace = signal<RuleTrace | null>(null);
  readonly expandedModal = signal(false);
  readonly onlyMatched = signal(false);
  readonly zoom = signal(1);

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.expandedModal()) {
      this.closeModal();
    }
  }

  ngAfterViewInit(): void {
    this.scheduleCenterViewport(false);
  }

  ngOnChanges(): void {
    this.scheduleCenterViewport(false);
    if (this.expandedModal()) {
      this.scheduleCenterViewport(true);
    }
  }

  openModal(): void {
    this.zoom.set(1);
    this.expandedModal.set(true);
    this.scheduleCenterViewport(true);
  }

  closeModal(): void {
    this.expandedModal.set(false);
  }

  toggleOnlyMatched(): void {
    this.onlyMatched.update((current) => !current);
    this.scheduleCenterViewport(this.expandedModal());
  }

  private scheduleCenterViewport(inModal: boolean): void {
    setTimeout(() => {
      const selector = inModal ? '.flow-viewport-modal' : '.tree-shell .flow-viewport';
      const viewport = document.querySelector<HTMLElement>(selector);
      if (!viewport) return;

      const rules = this.displayedRules();
      const firstMatchedIdx = rules.findIndex((r) => r.matched);
      const targetCenter =
        firstMatchedIdx >= 0 ? this.ruleCenterX(firstMatchedIdx) : this.stageCenterX();
      const scale = inModal ? this.zoom() : 1;
      const desiredLeft = Math.max(0, targetCenter * scale - viewport.clientWidth / 2);
      viewport.scrollTo({ left: desiredLeft, behavior: 'smooth' });
    }, 30);
  }

  adjustZoom(delta: number): void {
    const next = Math.min(1.35, Math.max(0.6, Math.round((this.zoom() + delta) * 100) / 100));
    this.zoom.set(next);
  }

  scrollStage(inModal: boolean, deltaX: number): void {
    const selector = inModal ? '.flow-viewport-modal' : '.tree-shell .flow-viewport';
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      el.scrollBy({ left: deltaX, behavior: 'smooth' });
    }
  }

  selectTrace(trace: RuleTrace): void {
    this.selectedTrace.set(this.selectedTrace()?.ruleId === trace.ruleId ? null : trace);
  }

  allRules(): DisplayRuleNode[] {
    if (this.result && this.result.ruleTraces.length > 0) {
      return this.result.ruleTraces.map((trace) => ({
        id: trace.ruleId,
        name: trace.ruleName,
        priority: trace.priority,
        mode: trace.mode,
        matched: trace.matched,
        skipped: trace.skipped,
        shadow: trace.matched && trace.mode === 'SHADOW',
        summary: this.summarizeTrace(trace),
        latencyLabel: this.formatLatency(trace.durationMicros),
        statusLabel: this.traceStatusLabel(trace),
        trace,
      }));
    }
    if (this.revision && this.revision.rules.length > 0) {
      return [...this.revision.rules]
        .sort((a, b) => b.priority - a.priority)
        .map((rule) => {
          const score = rule.score ?? 0;
          return {
            id: rule.id,
            name: rule.name,
            priority: rule.priority,
            mode: rule.mode,
            matched: false,
            skipped: false,
            shadow: false,
            summary: `${rule.decision ?? 'SCORE'} (${score > 0 ? '+' : ''}${score})`,
            latencyLabel: 'aguardando',
            statusLabel: rule.mode === 'SHADOW' ? 'SHADOW' : '—',
            trace: null,
          };
        });
    }
    return [];
  }

  displayedRules(): DisplayRuleNode[] {
    const all = this.allRules();
    if (this.onlyMatched() && this.result) {
      const matched = all.filter((r) => r.matched);
      if (matched.length > 0) {
        return matched;
      }
    }
    return all;
  }

  totalRuleCount(): number {
    return this.allRules().length;
  }

  matchedRuleCount(): number {
    return this.allRules().filter((r) => r.matched).length;
  }

  hasProfilingLevel(): boolean {
    return (
      this.derivedEntries().length > 0 ||
      Boolean(this.revision && (this.revision.counters.length > 0 || this.revision.precedents.length > 0))
    );
  }

  // Exact shared pixel math so SVG Bezier curves align center-to-center with HTML cards
  rulesRowWidth(): number {
    const count = this.displayedRules().length;
    if (count === 0) return 0;
    return count * LivingDecisionTreeComponent.RULE_WIDTH + (count - 1) * LivingDecisionTreeComponent.RULE_GAP;
  }

  fruitsRowWidth(): number {
    const count = this.fruits().length;
    if (count === 0) return 0;
    return count * LivingDecisionTreeComponent.FRUIT_WIDTH + (count - 1) * LivingDecisionTreeComponent.FRUIT_GAP;
  }

  stageWidth(): number {
    return Math.max(LivingDecisionTreeComponent.MIN_STAGE_WIDTH, this.rulesRowWidth(), this.fruitsRowWidth());
  }

  stageCenterX(): number {
    return this.stageWidth() / 2;
  }

  ruleCenterX(index: number): number {
    const leftOffset = (this.stageWidth() - this.rulesRowWidth()) / 2;
    return (
      leftOffset +
      index * (LivingDecisionTreeComponent.RULE_WIDTH + LivingDecisionTreeComponent.RULE_GAP) +
      LivingDecisionTreeComponent.RULE_WIDTH / 2
    );
  }

  fruitCenterX(index: number): number {
    const leftOffset = (this.stageWidth() - this.fruitsRowWidth()) / 2;
    return (
      leftOffset +
      index * (LivingDecisionTreeComponent.FRUIT_WIDTH + LivingDecisionTreeComponent.FRUIT_GAP) +
      LivingDecisionTreeComponent.FRUIT_WIDTH / 2
    );
  }

  fanOutPath(ruleIndex: number): string {
    const x1 = this.stageCenterX();
    const x2 = this.ruleCenterX(ruleIndex);
    return `M ${x1} 0 C ${x1} 28, ${x2} 22, ${x2} 56`;
  }

  ruleToDecisionPath(ruleIndex: number, fruitIndex: number): string {
    const x1 = this.ruleCenterX(ruleIndex);
    const x2 = this.fruitCenterX(fruitIndex);
    return `M ${x1} 0 C ${x1} 34, ${x2} 28, ${x2} 64`;
  }

  centerToDecisionPath(fruitIndex: number): string {
    const x1 = this.stageCenterX();
    const x2 = this.fruitCenterX(fruitIndex);
    return `M ${x1} 0 C ${x1} 34, ${x2} 28, ${x2} 64`;
  }

  winningFruitIndex(): number {
    if (!this.result) return -1;
    return this.fruits().findIndex((f) => f.code === this.result?.decision);
  }

  fallbackFruitIndex(ruleIndex: number): number {
    const fruitCount = this.fruits().length;
    const ruleCount = this.displayedRules().length;
    if (fruitCount === 0) return 0;
    if (ruleCount <= 1) return Math.floor(fruitCount / 2);
    const ratio = ruleIndex / (ruleCount - 1);
    return Math.min(fruitCount - 1, Math.round(ratio * (fruitCount - 1)));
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
      return [...this.revision.decisions].sort((a, b) => b.severity - a.severity);
    }
    return [
      { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#B91C1C' },
      { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#B45309' },
      { code: 'CHALLENGE', label: 'Desafio 2FA', severity: 50, color: '#B45309' },
      { code: 'APPROVE', label: 'Aprovar', severity: 10, color: '#047857' },
    ];
  }

  isFruitHit(code: string): boolean {
    return Boolean(this.result && this.result.decision === code);
  }

  isApproveCode(code: string | null | undefined): boolean {
    return code === 'APPROVE' || code === 'ALLOW' || code === 'LIBERAR';
  }

  isDeclineCode(code: string | null | undefined): boolean {
    return code === 'DECLINE' || code === 'BLOCK' || code === 'DENY' || code === 'BLOQUEAR';
  }

  isWarnCode(code: string | null | undefined): boolean {
    return !this.isApproveCode(code) && !this.isDeclineCode(code);
  }

  decisionWireClass(code: string | null | undefined): string {
    if (this.isDeclineCode(code)) return 'wire-danger';
    if (this.isApproveCode(code)) return 'wire-active';
    return 'wire-warn';
  }

  verdictPillClass(code: string | null | undefined): string {
    if (this.isDeclineCode(code)) return 'verdict-pill-decline';
    if (this.isApproveCode(code)) return 'verdict-pill-approve';
    return 'verdict-pill-warn';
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

  traceStatusLabel(trace: RuleTrace): string {
    if (trace.skipped) return 'SKIP';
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
