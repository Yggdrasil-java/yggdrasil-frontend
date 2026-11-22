import { Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EvaluationResult } from '../../domain/evaluation.models';
import { BpmnFlowDiagram, BpmnFlowNode, BpmnNodeStatus } from '../../domain/bpmn-flow.models';
import { buildBpmnExecutionFlow } from '../../domain/bpmn-flow.builder';
import { ConditionTraceTreeComponent } from './condition-trace-tree.component';

@Component({
  selector: 'ygg-bpmn-execution-flow',
  standalone: true,
  imports: [CommonModule, ConditionTraceTreeComponent],
  template: `
    @if (diagram(); as flow) {
      <div class="bpmn-wrapper">
        <!-- Toolbar -->
        <div class="row bpmn-toolbar">
          <div class="row" style="gap: 12px; font-size: 12px;">
            <span class="legend-item"><span class="dot dot-match"></span> MATCHED</span>
            <span class="legend-item"><span class="dot dot-shadow"></span> SHADOW</span>
            <span class="legend-item"><span class="dot dot-miss"></span> NO MATCH</span>
            <span class="legend-item"><span class="dot dot-skip"></span> SKIPPED</span>
          </div>
          <span class="spacer"></span>
          <div class="row" style="gap: 6px; flex-wrap: wrap;">
            @if (totalRuleCount() > 1) {
              <button
                class="btn btn-sm"
                [class.btn-primary]="matchedOnly()"
                type="button"
                (click)="toggleMatchedOnly()"
                title="Ocultar regras que não dispararam (ideal para modelos com muitas regras)"
              >
                {{ matchedOnly() ? 'Apenas Disparadas (' + matchedRuleCount() + '/' + totalRuleCount() + ')' : 'Todas Regras (' + totalRuleCount() + ')' }}
              </button>
            }
            <button
              class="btn btn-sm"
              [class.btn-primary]="!replaying()"
              type="button"
              (click)="toggleReplay()"
            >
              {{ replaying() ? 'Pausar Replay' : '▶ Replay Fluxo' }}
            </button>
            <button
              class="btn btn-sm"
              type="button"
              title="Passo anterior"
              (click)="stepReplay(-1)"
            >
              ‹
            </button>
            <button
              class="btn btn-sm"
              type="button"
              title="Próximo passo"
              (click)="stepReplay(1)"
            >
              ›
            </button>
            @if (replayStepIndex() !== null) {
              <span class="badge badge-info mono">
                Passo {{ (replayStepIndex() ?? 0) + 1 }}/{{ flow.nodes.length }}
              </span>
              <button class="btn btn-sm" type="button" (click)="stopReplay()">Mostrar Tudo</button>
            }
            <button class="btn btn-sm" type="button" (click)="adjustZoom(-0.15)">-</button>
            <span class="mono muted" style="min-width: 46px; text-align: center;">{{ (zoom() * 100) | number:'1.0-0' }}%</span>
            <button class="btn btn-sm" type="button" (click)="adjustZoom(0.15)">+</button>
            <button class="btn btn-sm" type="button" (click)="resetZoom()">100%</button>
            <button class="btn btn-sm" type="button" (click)="exportSvg()">Exportar SVG</button>
          </div>
        </div>

        <!-- Scrollable BPMN Canvas -->
        <div class="bpmn-canvas">
          <svg
            #svgCanvas
            xmlns="http://www.w3.org/2000/svg"
            [attr.width]="flow.width * zoom()"
            [attr.height]="flow.height * zoom()"
            [attr.viewBox]="'0 0 ' + flow.width + ' ' + flow.height"
            class="bpmn-svg"
          >
            <defs>
              <pattern id="ygg-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#1e293b" />
              </pattern>
              <marker id="arrow-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
              <marker id="arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
              </marker>
              <marker id="arrow-shadow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
              </marker>
              <filter id="ygg-token-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <rect x="0" y="0" [attr.width]="flow.width" [attr.height]="flow.height" fill="#0b1510" />
            <rect x="0" y="0" [attr.width]="flow.width" [attr.height]="flow.height" fill="url(#ygg-dot-grid)" />

            <!-- BPMN Swimlane Phase Bands -->
            @for (lane of swimlanes(flow); track lane.label) {
              <g>
                <rect
                  [attr.x]="lane.x"
                  y="6"
                  [attr.width]="lane.width"
                  [attr.height]="flow.height - 12"
                  rx="8"
                  fill="rgba(30, 41, 59, 0.24)"
                  stroke="rgba(51, 65, 85, 0.45)"
                  stroke-dasharray="4 4"
                />
                <text
                  [attr.x]="lane.x + 10"
                  y="22"
                  fill="#64748b"
                  font-size="10"
                  font-weight="700"
                  letter-spacing="0.08em"
                  font-family="JetBrains Mono, monospace"
                >
                  {{ lane.label }}
                </text>
              </g>
            }

            <!-- Sequence Flow Edges with Flowing Dash & Animated Token Pulse -->
            @for (edge of flow.edges; track edge.id; let idx = $index) {
              <g class="bpmn-edge-group" [attr.opacity]="isEdgeVisibleInReplay(idx) ? 1 : 0.14">
                <!-- Base track -->
                <path
                  [attr.d]="edgePath(edge)"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.22)"
                  stroke-width="2"
                />
                <!-- Animated flowing flow-stroke -->
                <path
                  [attr.d]="edgePath(edge)"
                  fill="none"
                  class="edge-animated"
                  [class.edge-replay-current]="isEdgeActiveInReplay(idx)"
                  [attr.stroke]="edgeStroke(edge, idx)"
                  [attr.stroke-width]="isEdgeActiveInReplay(idx) ? 3.2 : (edge.highlighted ? 2.5 : 2)"
                  [attr.stroke-dasharray]="edge.dashed ? '6 4' : '10 6'"
                  [attr.marker-end]="edge.dashed ? 'url(#arrow-shadow)' : (edge.highlighted || isEdgeActiveInReplay(idx) ? 'url(#arrow-active)' : 'url(#arrow-muted)')"
                />
                <!-- Traveling glowing token along visible sequence flow -->
                @if (isEdgeVisibleInReplay(idx)) {
                  <circle
                    [attr.r]="isEdgeActiveInReplay(idx) ? 4.5 : 3.2"
                    [attr.fill]="edge.dashed ? '#fbbf24' : (edge.highlighted || isEdgeActiveInReplay(idx) ? '#34d399' : '#38bdf8')"
                    filter="url(#ygg-token-glow)"
                  >
                    <animateMotion
                      [attr.dur]="isEdgeActiveInReplay(idx) ? '0.65s' : '1.9s'"
                      [attr.begin]="(idx * 0.18) + 's'"
                      repeatCount="indefinite"
                      [attr.path]="edgePath(edge)"
                    />
                  </circle>
                }
                @if (edge.label) {
                  <text
                    [attr.x]="(edge.x1 + edge.x2) / 2"
                    [attr.y]="edge.y1 - 9"
                    text-anchor="middle"
                    [attr.fill]="edge.dashed ? '#fbbf24' : (edge.highlighted ? '#34d399' : '#94a3b8')"
                    font-size="10.5"
                    font-weight="600"
                    font-family="JetBrains Mono, monospace"
                  >
                    {{ edge.label }}
                  </text>
                }
              </g>
            }

            <!-- BPMN Nodes -->
            @for (node of flow.nodes; track node.id; let nodeIdx = $index) {
              <g
                class="bpmn-node"
                [class.selected]="selectedNode()?.id === node.id"
                [class.replay-active]="replayStepIndex() === nodeIdx"
                [attr.opacity]="isNodeVisibleInReplay(nodeIdx) ? 1 : 0.22"
                (click)="selectNode(node)"
              >
                @if (node.kind === 'START_EVENT') {
                  <!-- BPMN Start Event Circle -->
                  <circle
                    [attr.cx]="node.x + node.width / 2"
                    [attr.cy]="node.y + node.height / 2"
                    [attr.r]="node.width / 2 - 4"
                    fill="#064e3b"
                    stroke="#10b981"
                    [attr.stroke-width]="selectedNode()?.id === node.id ? 3.5 : 2.2"
                  />
                  <polygon
                    [attr.points]="playTrianglePoints(node)"
                    fill="#34d399"
                  />
                  <text
                    [attr.x]="node.x + node.width / 2"
                    [attr.y]="node.y + node.height + 16"
                    text-anchor="middle"
                    fill="#f1f5f9"
                    font-size="11.5"
                    font-weight="600"
                    font-family="Inter, sans-serif"
                  >
                    {{ node.title }}
                  </text>
                  <text
                    [attr.x]="node.x + node.width / 2"
                    [attr.y]="node.y + node.height + 31"
                    text-anchor="middle"
                    fill="#94a3b8"
                    font-size="10"
                    font-family="JetBrains Mono, monospace"
                  >
                    {{ node.subtitle }}
                  </text>
                } @else if (node.kind === 'END_EVENT') {
                  <!-- BPMN End Event Double-Ring Circle -->
                  <circle
                    [attr.cx]="node.x + node.width / 2"
                    [attr.cy]="node.y + node.height / 2"
                    [attr.r]="node.width / 2 - 3"
                    [attr.fill]="endFill(node.status)"
                    [attr.stroke]="statusStroke(node.status)"
                    [attr.stroke-width]="selectedNode()?.id === node.id ? 4.5 : 3.5"
                  />
                  <circle
                    [attr.cx]="node.x + node.width / 2"
                    [attr.cy]="node.y + node.height / 2"
                    [attr.r]="node.width / 2 - 9"
                    fill="none"
                    [attr.stroke]="statusStroke(node.status)"
                    stroke-width="1.2"
                  />
                  <text
                    [attr.x]="node.x + node.width / 2"
                    [attr.y]="node.y + node.height / 2 + 4"
                    text-anchor="middle"
                    fill="#f8fafc"
                    font-size="10"
                    font-weight="700"
                    font-family="JetBrains Mono, monospace"
                  >
                    {{ shortDecision(node.title) }}
                  </text>
                  <text
                    [attr.x]="node.x + node.width / 2"
                    [attr.y]="node.y + node.height + 16"
                    text-anchor="middle"
                    [attr.fill]="statusStroke(node.status)"
                    font-size="12"
                    font-weight="700"
                    font-family="Inter, sans-serif"
                  >
                    {{ node.title }}
                  </text>
                  <text
                    [attr.x]="node.x + node.width / 2"
                    [attr.y]="node.y + node.height + 31"
                    text-anchor="middle"
                    fill="#94a3b8"
                    font-size="10"
                    font-family="JetBrains Mono, monospace"
                  >
                    {{ node.subtitle }}
                  </text>
                } @else {
                  <!-- Task / Rule Gateway Card -->
                  <rect
                    [attr.x]="node.x"
                    [attr.y]="node.y"
                    [attr.width]="node.width"
                    [attr.height]="node.height"
                    rx="10"
                    [attr.fill]="nodeFill(node.status)"
                    [attr.stroke]="selectedNode()?.id === node.id ? '#38bdf8' : statusStroke(node.status)"
                    [attr.stroke-width]="selectedNode()?.id === node.id ? 2.6 : 1.5"
                    [attr.stroke-dasharray]="node.status === 'SHADOW' ? '6 3' : null"
                  />

                  <!-- BPMN Gateway Diamond Badge at top center for rule & final rule nodes -->
                  @if (node.kind === 'RULE_GATEWAY' || node.kind === 'FINAL_RULES_GATEWAY') {
                    <polygon
                      [attr.points]="gatewayDiamondPoints(node)"
                      fill="#0f172a"
                      [attr.stroke]="statusStroke(node.status)"
                      stroke-width="1.6"
                    />
                    <text
                      [attr.x]="node.x + node.width / 2"
                      [attr.y]="node.y + 4"
                      text-anchor="middle"
                      [attr.fill]="statusStroke(node.status)"
                      font-size="10.5"
                      font-weight="700"
                      font-family="JetBrains Mono, monospace"
                    >
                      {{ node.kind === 'FINAL_RULES_GATEWAY' ? 'X' : (node.status === 'MATCHED' ? '✓' : (node.status === 'SHADOW' ? 'S' : '?')) }}
                    </text>
                  }

                  <!-- Header -->
                  <text
                    [attr.x]="node.x + 12"
                    [attr.y]="node.y + 26"
                    fill="#f8fafc"
                    font-size="12"
                    font-weight="600"
                    font-family="Inter, sans-serif"
                  >
                    {{ node.title }}
                  </text>
                  <text
                    [attr.x]="node.x + 12"
                    [attr.y]="node.y + 42"
                    fill="#94a3b8"
                    font-size="10"
                    font-family="JetBrains Mono, monospace"
                  >
                    {{ node.subtitle }}
                  </text>

                  <!-- Status / Score Pill -->
                  @if (node.badgeText) {
                    <rect
                      [attr.x]="node.x + 12"
                      [attr.y]="node.y + 52"
                      [attr.width]="node.width - 24"
                      height="22"
                      rx="5"
                      [attr.fill]="badgeBg(node.status)"
                    />
                    <text
                      [attr.x]="node.x + 20"
                      [attr.y]="node.y + 66.5"
                      [attr.fill]="statusStroke(node.status)"
                      font-size="10.5"
                      font-weight="600"
                      font-family="JetBrains Mono, monospace"
                    >
                      {{ node.badgeText }}
                    </text>
                  }

                  <!-- Mini Condition Check Chips directly on the BPMN card -->
                  @for (cond of node.conditions; track $index) {
                    <g>
                      <rect
                        [attr.x]="node.x + 12"
                        [attr.y]="node.y + 82 + $index * 21"
                        [attr.width]="node.width - 24"
                        height="17"
                        rx="4"
                        [attr.fill]="cond.matched ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.12)'"
                      />
                      <text
                        [attr.x]="node.x + 18"
                        [attr.y]="node.y + 93.5 + $index * 21"
                        [attr.fill]="cond.matched ? '#34d399' : '#fca5a5'"
                        font-size="9.8"
                        font-family="JetBrains Mono, monospace"
                      >
                        {{ cond.matched ? '✓' : '✗' }} {{ cond.label }}
                      </text>
                    </g>
                  }

                  <!-- Duration micro-badge bottom right -->
                  @if (node.durationMicros !== null) {
                    <text
                      [attr.x]="node.x + node.width - 10"
                      [attr.y]="node.y + node.height - 8"
                      text-anchor="end"
                      fill="#64748b"
                      font-size="9.5"
                      font-family="JetBrains Mono, monospace"
                    >
                      {{ node.durationMicros }} us
                    </text>
                  }
                }
              </g>
            }
          </svg>
        </div>

        <!-- Interactive Node Inspector -->
        @if (selectedNode(); as active) {
          <div class="inspector-panel">
            <div class="row" style="margin-bottom: 10px;">
              <span class="badge" [ngClass]="inspectorBadgeClass(active.status)">
                {{ active.kind }}
              </span>
              <strong>{{ active.title }}</strong>
              <span class="muted mono">{{ active.subtitle }}</span>
              <span class="spacer"></span>
              @if (active.scoreAfterStep !== undefined) {
                <span class="badge badge-info mono">Score ate aqui: {{ active.scoreAfterStep | number:'1.0-2' }}</span>
              }
              @if (active.durationMicros !== null) {
                <span class="badge badge-archived mono">{{ active.durationMicros }} us</span>
              }
            </div>

            @if (active.reasonCodes && active.reasonCodes.length > 0) {
              <div class="row" style="margin-bottom: 10px;">
                <span class="muted" style="font-size: 12px;">Reason Codes:</span>
                @for (rc of active.reasonCodes; track rc) {
                  <span class="badge badge-info mono">{{ rc }}</span>
                }
              </div>
            }

            @if (active.kind === 'PROFILING_TASK' && active.derivedAttributes) {
              <div class="derived-grid">
                @for (entry of entries(active.derivedAttributes); track entry[0]) {
                  <div class="derived-row">
                    <span class="muted mono">{{ entry[0] }}</span>
                    <strong class="mono">{{ formatAny(entry[1]) }}</strong>
                  </div>
                }
              </div>
            }

            @if (active.ruleTrace?.conditionTrace; as conditionTrace) {
              <div>
                <div class="muted" style="font-size: 11.5px; margin-bottom: 4px;">
                  CONDICOES AVALIADAS NESTE NO (CLIQUE EM OUTRO NO NO DIAGRAMA PARA INSPECIONAR)
                </div>
                <ygg-condition-trace-tree [trace]="conditionTrace" />
              </div>
            } @else if (active.kind === 'START_EVENT') {
              <div class="muted" style="font-size: 12.5px;">
                Requisicao iniciada na revisao <span class="mono">{{ active.badgeText }}</span>.
                Clique em qualquer regra no diagrama acima para inspecionar as condicoes e valores avaliados.
              </div>
            } @else if (active.kind === 'END_EVENT') {
              <div class="muted" style="font-size: 12.5px;">
                Decisao consolidada: <strong class="mono">{{ active.title }}</strong> ({{ active.subtitle }}).
              </div>
            }
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .bpmn-wrapper {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .bpmn-toolbar {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .btn-sm {
      padding: 4px 10px;
      font-size: 12px;
    }
    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: var(--text-secondary);
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      display: inline-block;
    }
    .dot-match { background: #10b981; }
    .dot-shadow { background: #f59e0b; }
    .dot-miss { background: #64748b; }
    .dot-skip { background: #334155; }
    .bpmn-canvas {
      overflow-x: auto;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: #0b1510;
    }
    .bpmn-svg {
      display: block;
    }
    .bpmn-edge-group {
      transition: opacity 0.3s ease;
    }
    .bpmn-node {
      cursor: pointer;
      transition: opacity 0.3s ease, transform 0.25s ease;
    }
    .bpmn-node.replay-active rect,
    .bpmn-node.replay-active circle {
      animation: yggNodePulse 1.1s ease-in-out infinite;
    }
    .edge-animated {
      animation: yggFlowDash 1.15s linear infinite;
    }
    .edge-replay-current {
      animation: yggFlowDash 0.45s linear infinite;
      filter: drop-shadow(0 0 6px rgba(16, 185, 129, 0.75));
    }
    @keyframes yggFlowDash {
      from { stroke-dashoffset: 32; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes yggNodePulse {
      0%, 100% { filter: drop-shadow(0 0 6px rgba(16, 185, 129, 0.55)); }
      50% { filter: drop-shadow(0 0 15px rgba(52, 211, 153, 0.95)); }
    }
    .bpmn-node:hover rect,
    .bpmn-node:hover circle {
      filter: brightness(1.12);
    }
    .inspector-panel {
      padding: 14px;
      border-radius: 9px;
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
    }
    .derived-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .derived-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 10px;
      border-radius: 6px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 12.5px;
    }
  `],
})
export class BpmnExecutionFlowComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) result!: EvaluationResult;
  @ViewChild('svgCanvas') svgCanvas?: ElementRef<SVGSVGElement>;

  readonly diagram = signal<BpmnFlowDiagram | null>(null);
  readonly selectedNode = signal<BpmnFlowNode | null>(null);
  readonly zoom = signal(1);
  readonly replaying = signal(false);
  readonly replayStepIndex = signal<number | null>(null);
  readonly matchedOnly = signal(false);
  readonly totalRuleCount = signal(0);
  readonly matchedRuleCount = signal(0);

  private replayTimer: ReturnType<typeof setInterval> | null = null;

  ngOnChanges(): void {
    this.stopReplay();
    if (!this.result) {
      this.diagram.set(null);
      this.selectedNode.set(null);
      this.totalRuleCount.set(0);
      this.matchedRuleCount.set(0);
      return;
    }
    const traces = this.result.ruleTraces ?? [];
    this.totalRuleCount.set(traces.length);
    this.matchedRuleCount.set(traces.filter((t) => t.matched).length);
    // Auto-focus matched rules when a model has many rules (> 8) to keep BPMN clean
    this.matchedOnly.set(traces.length > 8 && traces.some((t) => t.matched));
    this.rebuildDiagram();
  }

  toggleMatchedOnly(): void {
    this.stopReplay();
    this.matchedOnly.update((v) => !v);
    this.rebuildDiagram();
  }

  private rebuildDiagram(): void {
    if (!this.result) return;
    const effectiveResult: EvaluationResult = this.matchedOnly()
      ? {
          ...this.result,
          ruleTraces: (this.result.ruleTraces ?? []).filter((t) => t.matched),
        }
      : this.result;

    const flow = buildBpmnExecutionFlow(effectiveResult);
    this.diagram.set(flow);

    const firstMatchedRule = flow.nodes.find((n) => n.kind === 'RULE_GATEWAY' && n.status === 'MATCHED');
    const firstRule = flow.nodes.find((n) => n.kind === 'RULE_GATEWAY');
    this.selectedNode.set(firstMatchedRule ?? firstRule ?? flow.nodes[flow.nodes.length - 1] ?? null);
  }

  ngOnDestroy(): void {
    this.stopReplay();
  }

  toggleReplay(): void {
    if (this.replaying()) {
      this.pauseReplay();
      return;
    }
    const flow = this.diagram();
    if (!flow || flow.nodes.length === 0) return;

    const current = this.replayStepIndex();
    const startIndex = current === null || current >= flow.nodes.length - 1 ? 0 : current;
    this.replayStepIndex.set(startIndex);
    this.selectedNode.set(flow.nodes[startIndex]);
    this.replaying.set(true);

    this.replayTimer = setInterval(() => {
      const idx = this.replayStepIndex() ?? 0;
      if (idx + 1 >= flow.nodes.length) {
        this.pauseReplay();
        return;
      }
      const next = idx + 1;
      this.replayStepIndex.set(next);
      this.selectedNode.set(flow.nodes[next]);
    }, 650);
  }

  pauseReplay(): void {
    this.replaying.set(false);
    if (this.replayTimer !== null) {
      clearInterval(this.replayTimer);
      this.replayTimer = null;
    }
  }

  stopReplay(): void {
    this.pauseReplay();
    this.replayStepIndex.set(null);
  }

  stepReplay(delta: number): void {
    const flow = this.diagram();
    if (!flow || flow.nodes.length === 0) return;
    this.pauseReplay();
    const cur = this.replayStepIndex();
    const next = cur === null
      ? (delta > 0 ? 0 : flow.nodes.length - 1)
      : Math.max(0, Math.min(flow.nodes.length - 1, cur + delta));
    this.replayStepIndex.set(next);
    this.selectedNode.set(flow.nodes[next]);
  }

  isNodeVisibleInReplay(nodeIndex: number): boolean {
    const step = this.replayStepIndex();
    return step === null || nodeIndex <= step;
  }

  isEdgeVisibleInReplay(edgeIndex: number): boolean {
    const step = this.replayStepIndex();
    return step === null || edgeIndex < step;
  }

  isEdgeActiveInReplay(edgeIndex: number): boolean {
    const step = this.replayStepIndex();
    return step !== null && edgeIndex === step - 1;
  }

  edgePath(edge: { x1: number; y1: number; x2: number; y2: number }): string {
    const endX = edge.x2 - 4;
    if (Math.abs(edge.y1 - edge.y2) < 2) {
      return `M ${edge.x1} ${edge.y1} L ${endX} ${edge.y2}`;
    }
    const midX = (edge.x1 + endX) / 2;
    return `M ${edge.x1} ${edge.y1} C ${midX} ${edge.y1}, ${midX} ${edge.y2}, ${endX} ${edge.y2}`;
  }

  edgeStroke(edge: { dashed?: boolean; highlighted?: boolean }, idx: number): string {
    if (edge.dashed) return '#f59e0b';
    if (this.isEdgeActiveInReplay(idx)) return '#34d399';
    return edge.highlighted ? '#10b981' : '#38bdf8';
  }

  swimlanes(flow: BpmnFlowDiagram): { label: string; x: number; width: number }[] {
    const groups = new Map<string, { minX: number; maxX: number }>();
    for (const node of flow.nodes) {
      const label = this.laneLabel(node.kind);
      const cur = groups.get(label);
      const left = node.x - 12;
      const right = node.x + node.width + 12;
      if (!cur) {
        groups.set(label, { minX: left, maxX: right });
      } else {
        cur.minX = Math.min(cur.minX, left);
        cur.maxX = Math.max(cur.maxX, right);
      }
    }
    return Array.from(groups.entries()).map(([label, bounds]) => ({
      label,
      x: Math.max(4, bounds.minX),
      width: Math.max(64, bounds.maxX - bounds.minX),
    }));
  }

  private laneLabel(kind: BpmnFlowNode['kind']): string {
    switch (kind) {
      case 'START_EVENT':
        return 'INGESTÃO';
      case 'PROFILING_TASK':
        return 'PROFILING';
      case 'RULE_GATEWAY':
        return 'REGRAS & SCORE';
      case 'FINAL_RULES_GATEWAY':
        return 'FINAL RULES';
      case 'END_EVENT':
        return 'DECISÃO';
    }
  }

  selectNode(node: BpmnFlowNode): void {
    this.selectedNode.set(node);
  }

  adjustZoom(delta: number): void {
    const next = Math.max(0.55, Math.min(1.6, Number((this.zoom() + delta).toFixed(2))));
    this.zoom.set(next);
  }

  resetZoom(): void {
    this.zoom.set(1);
  }

  exportSvg(): void {
    const svg = this.svgCanvas?.nativeElement;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const content = serializer.serializeToString(svg);
    const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yggdrasil-bpmn-${this.result.eventId ?? 'evaluation'}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  }

  playTrianglePoints(node: BpmnFlowNode): string {
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    return `${cx - 7},${cy - 10} ${cx + 11},${cy} ${cx - 7},${cy + 10}`;
  }

  gatewayDiamondPoints(node: BpmnFlowNode): string {
    const cx = node.x + node.width / 2;
    const cy = node.y;
    const r = 13;
    return `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
  }

  statusStroke(status: BpmnNodeStatus): string {
    switch (status) {
      case 'MATCHED':
      case 'DECISION_APPROVE':
        return '#10b981';
      case 'SHADOW':
      case 'DECISION_WARN':
        return '#f59e0b';
      case 'DECISION_DECLINE':
        return '#ef4444';
      case 'PASSED':
        return '#38bdf8';
      case 'SKIPPED':
        return '#334155';
      default:
        return '#475569';
    }
  }

  nodeFill(status: BpmnNodeStatus): string {
    switch (status) {
      case 'MATCHED':
        return '#0f2922';
      case 'SHADOW':
        return '#261d0f';
      case 'PASSED':
        return '#0f1f33';
      case 'SKIPPED':
        return '#0c1220';
      default:
        return '#111827';
    }
  }

  endFill(status: BpmnNodeStatus): string {
    switch (status) {
      case 'DECISION_APPROVE':
        return '#064e3b';
      case 'DECISION_DECLINE':
        return '#450a0a';
      case 'DECISION_WARN':
        return '#451a03';
      default:
        return '#0f172a';
    }
  }

  badgeBg(status: BpmnNodeStatus): string {
    switch (status) {
      case 'MATCHED':
        return 'rgba(16, 185, 129, 0.16)';
      case 'SHADOW':
        return 'rgba(245, 158, 11, 0.16)';
      case 'PASSED':
        return 'rgba(56, 189, 248, 0.14)';
      default:
        return 'rgba(148, 163, 184, 0.1)';
    }
  }

  inspectorBadgeClass(status: BpmnNodeStatus): string {
    switch (status) {
      case 'MATCHED':
      case 'DECISION_APPROVE':
        return 'badge-champion';
      case 'SHADOW':
      case 'DECISION_WARN':
        return 'badge-challenger';
      case 'DECISION_DECLINE':
        return 'badge-danger';
      case 'PASSED':
        return 'badge-info';
      default:
        return 'badge-archived';
    }
  }

  shortDecision(decision: string): string {
    return decision.length > 7 ? decision.slice(0, 7) : decision;
  }

  entries(map: Record<string, unknown>): [string, unknown][] {
    return Object.entries(map);
  }

  formatAny(value: unknown): string {
    return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? 'null');
  }
}
