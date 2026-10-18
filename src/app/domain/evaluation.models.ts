export type TraceLevel = 'FULL' | 'MATCHED_ONLY' | 'NONE';

export interface EvaluateEventRequest {
  eventId?: string | null;
  timestamp?: string | null;
  facts: Record<string, unknown>;
  actualLabel?: string | null;
}

export interface EvaluateBatchRequest {
  events: EvaluateEventRequest[];
  recordEvent?: boolean | null;
  traceLevel?: TraceLevel;
  concurrent?: boolean;
  maxConcurrency?: number;
}

export interface MatchedRule {
  ruleId: string;
  ruleName: string;
  priority: number;
  score: number | null;
  scoreMode: string | null;
  decision: string | null;
  reasonCodes: string[];
  output: Record<string, unknown>;
}

export interface GroupTrace {
  type: 'GROUP';
  operator: 'AND' | 'OR' | 'NOT';
  matched: boolean;
  children: ConditionTrace[];
}

export interface LeafTrace {
  type: 'CONDITION';
  field: string;
  operator: string;
  actualValue: unknown;
  expectedValue: unknown;
  valueField: string | null;
  matched: boolean;
}

export type ConditionTrace = GroupTrace | LeafTrace;

export interface RuleTrace {
  ruleId: string;
  ruleName: string;
  priority: number;
  mode: string;
  skipped: boolean;
  matched: boolean;
  conditionTrace: ConditionTrace | null;
  durationMicros: number;
}

export interface EvaluationResult {
  mandatorId: string;
  revisionId: string;
  revisionKey: string;
  revisionVersion: number;
  eventId: string | null;
  matched: boolean;
  decision: string | null;
  score: number;
  reasonCodes: string[];
  matchedRules: MatchedRule[];
  shadowMatchedRules: MatchedRule[];
  matchedFinalRule: MatchedRule | null;
  finalOutput: Record<string, unknown>;
  derivedAttributes: Record<string, unknown>;
  ruleTraces: RuleTrace[];
  finalRuleTraces: RuleTrace[];
  totalDurationMicros: number;
}
