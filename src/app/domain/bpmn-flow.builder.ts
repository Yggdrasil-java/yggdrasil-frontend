import {
  BpmnConditionSummary,
  BpmnFlowDiagram,
  BpmnFlowEdge,
  BpmnFlowNode,
  BpmnNodeStatus,
} from './bpmn-flow.models';
import { ConditionTrace, EvaluationResult, MatchedRule, RuleTrace } from './evaluation.models';

const CANVAS_PADDING_X = 36;
const SPINE_Y = 128;
const HORIZONTAL_GAP = 54;
const EVENT_SIZE = 74;
const PROFILING_WIDTH = 188;
const PROFILING_HEIGHT = 98;
const RULE_WIDTH = 224;
const RULE_BASE_HEIGHT = 114;
const FINAL_WIDTH = 210;
const FINAL_HEIGHT = 110;

export function buildBpmnExecutionFlow(result: EvaluationResult): BpmnFlowDiagram {
  const nodes: BpmnFlowNode[] = [];
  const edges: BpmnFlowEdge[] = [];

  const matchedByRuleId = new Map<string, MatchedRule>();
  for (const matched of result.matchedRules ?? []) {
    matchedByRuleId.set(matched.ruleId, matched);
  }
  const shadowByRuleId = new Map<string, MatchedRule>();
  for (const shadow of result.shadowMatchedRules ?? []) {
    shadowByRuleId.set(shadow.ruleId, shadow);
  }

  let cursorX = CANVAS_PADDING_X;
  let maxBottomY = SPINE_Y + 130;

  // 1. Start Event
  const startNode: BpmnFlowNode = {
    id: 'start-event',
    kind: 'START_EVENT',
    status: 'PASSED',
    title: 'Evento Recebido',
    subtitle: result.eventId ?? 'sandbox-event',
    badgeText: `${result.revisionKey} v${result.revisionVersion}`,
    durationMicros: null,
    x: cursorX,
    y: SPINE_Y - EVENT_SIZE / 2,
    width: EVENT_SIZE,
    height: EVENT_SIZE,
    conditions: [],
    scoreAfterStep: 0,
  };
  nodes.push(startNode);
  cursorX += EVENT_SIZE + HORIZONTAL_GAP;

  // 2. Profiling Service Task (Counters & Precedents)
  const derivedEntries = Object.entries(result.derivedAttributes ?? {});
  if (derivedEntries.length > 0) {
    const profilingNode: BpmnFlowNode = {
      id: 'profiling-task',
      kind: 'PROFILING_TASK',
      status: 'PASSED',
      title: 'Profiling & Contadores',
      subtitle: `${derivedEntries.length} atributo(s) derivado(s)`,
      badgeText: derivedEntries
        .slice(0, 2)
        .map(([k, v]) => `${shorten(k, 16)}=${formatCompact(v)}`)
        .join(' | '),
      durationMicros: null,
      x: cursorX,
      y: SPINE_Y - PROFILING_HEIGHT / 2,
      width: PROFILING_WIDTH,
      height: PROFILING_HEIGHT,
      conditions: [],
      derivedAttributes: result.derivedAttributes,
      scoreAfterStep: 0,
    };
    edges.push(connectNodes(startNode, profilingNode, true, false, 'facts'));
    nodes.push(profilingNode);
    cursorX += PROFILING_WIDTH + HORIZONTAL_GAP;
  }

  // 3. Standard Rules Gateways (in execution order)
  let previousNode = nodes[nodes.length - 1];
  let runningScore = 0;

  for (const trace of result.ruleTraces ?? []) {
    const matchedRule = matchedByRuleId.get(trace.ruleId) ?? shadowByRuleId.get(trace.ruleId) ?? null;
    const isShadow = trace.mode === 'SHADOW' && trace.matched;
    const status = resolveRuleStatus(trace, isShadow);

    if (trace.matched && !isShadow && matchedRule?.score != null) {
      runningScore = applyScore(runningScore, matchedRule.score, matchedRule.scoreMode);
    }

    const conditions = extractLeafSummaries(trace.conditionTrace, 3);
    const dynamicHeight = RULE_BASE_HEIGHT + Math.min(conditions.length, 3) * 22;
    const nodeY = SPINE_Y - dynamicHeight / 2;
    maxBottomY = Math.max(maxBottomY, nodeY + dynamicHeight + 44);

    const scoreBadge = buildScoreBadge(trace, matchedRule, isShadow);
    const ruleNode: BpmnFlowNode = {
      id: `rule-${trace.ruleId}`,
      kind: 'RULE_GATEWAY',
      status,
      title: shorten(trace.ruleName || trace.ruleId, 26),
      subtitle: `${trace.ruleId} · prio ${trace.priority}`,
      badgeText: scoreBadge,
      durationMicros: trace.durationMicros,
      x: cursorX,
      y: nodeY,
      width: RULE_WIDTH,
      height: dynamicHeight,
      conditions,
      ruleTrace: trace,
      matchedRule,
      reasonCodes: matchedRule?.reasonCodes ?? [],
      scoreAfterStep: runningScore,
    };

    const edgeHighlighted = trace.matched && !isShadow;
    const edgeLabel = trace.skipped
      ? 'skip'
      : isShadow
        ? 'shadow'
        : trace.matched
          ? 'match'
          : 'next';

    edges.push(connectNodes(previousNode, ruleNode, edgeHighlighted, isShadow, edgeLabel));
    nodes.push(ruleNode);
    previousNode = ruleNode;
    cursorX += RULE_WIDTH + HORIZONTAL_GAP;
  }

  // 4. Final Rules Exclusive Gateway
  const finalTraces = result.finalRuleTraces ?? [];
  if (finalTraces.length > 0 || result.matchedFinalRule) {
    const matchedFinalTrace = finalTraces.find((t) => t.matched) ?? finalTraces[0];
    const finalConditions = extractLeafSummaries(matchedFinalTrace?.conditionTrace ?? null, 3);
    const finalHeight = FINAL_HEIGHT + Math.min(finalConditions.length, 3) * 20;
    const finalY = SPINE_Y - finalHeight / 2;
    maxBottomY = Math.max(maxBottomY, finalY + finalHeight + 44);

    const finalNode: BpmnFlowNode = {
      id: 'final-rules-gateway',
      kind: 'FINAL_RULES_GATEWAY',
      status: result.matchedFinalRule ? 'MATCHED' : 'PASSED',
      title: result.matchedFinalRule ? shorten(result.matchedFinalRule.ruleName, 24) : 'Final Rules Gateway',
      subtitle: result.matchedFinalRule
        ? `Disparou final rule · _score=${formatNumber(result.score)}`
        : `${finalTraces.length} avaliada(s) · _score=${formatNumber(result.score)}`,
      badgeText: result.matchedFinalRule ? `-> ${result.matchedFinalRule.decision}` : 'fallback / severity',
      durationMicros: finalTraces.reduce((acc, item) => acc + (item.durationMicros ?? 0), 0),
      x: cursorX,
      y: finalY,
      width: FINAL_WIDTH,
      height: finalHeight,
      conditions: finalConditions,
      ruleTrace: matchedFinalTrace,
      matchedRule: result.matchedFinalRule,
      reasonCodes: result.matchedFinalRule?.reasonCodes ?? [],
      scoreAfterStep: result.score,
    };

    edges.push(connectNodes(previousNode, finalNode, Boolean(result.matchedFinalRule), false, `_score=${formatNumber(result.score)}`));
    nodes.push(finalNode);
    previousNode = finalNode;
    cursorX += FINAL_WIDTH + HORIZONTAL_GAP;
  }

  // 5. End Event (Final Decision)
  const endNode: BpmnFlowNode = {
    id: 'end-event',
    kind: 'END_EVENT',
    status: resolveDecisionStatus(result.decision),
    title: result.decision ?? 'SEM DECISAO',
    subtitle: `Score ${formatNumber(result.score)} · ${result.totalDurationMicros} us`,
    badgeText: result.reasonCodes.length > 0 ? result.reasonCodes.join(', ') : 'Sem reason codes',
    durationMicros: result.totalDurationMicros,
    x: cursorX,
    y: SPINE_Y - EVENT_SIZE / 2,
    width: EVENT_SIZE,
    height: EVENT_SIZE,
    conditions: [],
    reasonCodes: result.reasonCodes,
    scoreAfterStep: result.score,
  };
  edges.push(connectNodes(previousNode, endNode, true, false, result.decision ?? 'end'));
  nodes.push(endNode);

  return {
    width: cursorX + EVENT_SIZE + CANVAS_PADDING_X + 60,
    height: Math.max(290, maxBottomY),
    nodes,
    edges,
    summary: {
      totalStandardRules: (result.ruleTraces ?? []).length,
      matchedStandardRules: (result.matchedRules ?? []).length,
      shadowMatchedRules: (result.shadowMatchedRules ?? []).length,
      totalFinalRules: finalTraces.length,
      totalDurationMicros: result.totalDurationMicros,
    },
  };
}

function connectNodes(
  from: BpmnFlowNode,
  to: BpmnFlowNode,
  highlighted: boolean,
  dashed: boolean,
  label: string | null
): BpmnFlowEdge {
  return {
    id: `edge-${from.id}-${to.id}`,
    fromNodeId: from.id,
    toNodeId: to.id,
    x1: from.x + from.width,
    y1: from.y + from.height / 2,
    x2: to.x,
    y2: to.y + to.height / 2,
    highlighted,
    dashed,
    label,
  };
}

function resolveRuleStatus(trace: RuleTrace, isShadow: boolean): BpmnNodeStatus {
  if (trace.skipped) return 'SKIPPED';
  if (isShadow) return 'SHADOW';
  if (trace.matched) return 'MATCHED';
  return 'NOT_MATCHED';
}

function resolveDecisionStatus(decision: string | null): BpmnNodeStatus {
  switch (decision) {
    case 'APPROVE':
      return 'DECISION_APPROVE';
    case 'DECLINE':
      return 'DECISION_DECLINE';
    case 'CHALLENGE':
    case 'REVIEW':
      return 'DECISION_WARN';
    default:
      return 'PASSED';
  }
}

function buildScoreBadge(trace: RuleTrace, matchedRule: MatchedRule | null, isShadow: boolean): string {
  if (trace.skipped) return 'SKIPPED';
  if (isShadow) return 'SHADOW MATCH';
  if (!trace.matched) return 'NO MATCH';
  const parts: string[] = [];
  if (matchedRule?.score != null) {
    const modePrefix = matchedRule.scoreMode === 'SET' ? '=' : matchedRule.scoreMode === 'MAXIMUM' ? 'max ' : '+';
    parts.push(`${modePrefix}${formatNumber(matchedRule.score)}`);
  }
  if (matchedRule?.decision) {
    parts.push(matchedRule.decision);
  }
  return parts.length > 0 ? parts.join(' · ') : 'MATCHED';
}

function applyScore(current: number, ruleScore: number, mode: string | null): number {
  if (mode === 'SET') return ruleScore;
  if (mode === 'MAXIMUM') return Math.max(current, ruleScore);
  return current + ruleScore;
}

function extractLeafSummaries(trace: ConditionTrace | null, limit: number): BpmnConditionSummary[] {
  const out: BpmnConditionSummary[] = [];
  const walk = (node: ConditionTrace | null) => {
    if (!node || out.length >= limit) return;
    if (node.type === 'GROUP') {
      for (const child of node.children ?? []) {
        walk(child);
        if (out.length >= limit) break;
      }
      return;
    }
    const expected = node.valueField ? node.valueField : formatCompact(node.expectedValue);
    out.push({
      field: node.field,
      operator: node.operator,
      matched: node.matched,
      label: shorten(`${node.field} ${compactOperator(node.operator)} ${expected}`, 28),
    });
  };
  walk(trace);
  return out;
}

function compactOperator(operator: string): string {
  switch (operator) {
    case 'EQUALS':
      return '=';
    case 'NOT_EQUALS':
      return '!=';
    case 'GREATER_THAN':
      return '>';
    case 'GREATER_THAN_OR_EQUALS':
      return '>=';
    case 'LESS_THAN':
      return '<';
    case 'LESS_THAN_OR_EQUALS':
      return '<=';
    default:
      return operator;
  }
}

function formatCompact(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return JSON.stringify(value);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function shorten(text: string, maxLength: number): string {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1)}...`;
}
