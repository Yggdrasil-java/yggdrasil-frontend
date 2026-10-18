import { ConditionTrace, MatchedRule, RuleTrace } from './evaluation.models';

export type BpmnNodeKind =
  | 'START_EVENT'
  | 'PROFILING_TASK'
  | 'RULE_GATEWAY'
  | 'FINAL_RULES_GATEWAY'
  | 'END_EVENT';

export type BpmnNodeStatus =
  | 'PASSED'
  | 'MATCHED'
  | 'SHADOW'
  | 'NOT_MATCHED'
  | 'SKIPPED'
  | 'DECISION_APPROVE'
  | 'DECISION_WARN'
  | 'DECISION_DECLINE';

export interface BpmnConditionSummary {
  field: string;
  operator: string;
  matched: boolean;
  label: string;
}

export interface BpmnFlowNode {
  id: string;
  kind: BpmnNodeKind;
  status: BpmnNodeStatus;
  title: string;
  subtitle: string;
  badgeText: string | null;
  durationMicros: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
  conditions: BpmnConditionSummary[];
  ruleTrace?: RuleTrace;
  matchedRule?: MatchedRule | null;
  derivedAttributes?: Record<string, unknown>;
  reasonCodes?: string[];
  scoreAfterStep?: number;
}

export interface BpmnFlowEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  highlighted: boolean;
  dashed: boolean;
  label: string | null;
}

export interface BpmnFlowDiagram {
  width: number;
  height: number;
  nodes: BpmnFlowNode[];
  edges: BpmnFlowEdge[];
  summary: {
    totalStandardRules: number;
    matchedStandardRules: number;
    shadowMatchedRules: number;
    totalFinalRules: number;
    totalDurationMicros: number;
  };
}
