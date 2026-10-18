import { EventQuery, EventRecord } from './history.models';

export interface SimulationConfig {
  positiveLabel: string | null;
  alertDecisions: string[];
  maxChangedSamples: number;
}

export interface RunSimulationRequest {
  championRevisionId?: string | null;
  modelKey?: string | null;
  challengerRevisionIds: string[];
  config: SimulationConfig;
  historyQuery?: EventQuery | null;
  inlineEvents?: EventRecord[] | null;
}

export interface ConfusionMetrics {
  labeledEvents: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  trueNegatives: number;
  catchRate: number;
  falsePositiveRate: number;
  precision: number;
}

export interface RuleHitMetric {
  ruleId: string;
  ruleName: string;
  hitCount: number;
  hitRate: number;
}

export interface ModelMetrics {
  revisionId: string;
  revisionVersion: number;
  decisionCounts: Record<string, number>;
  averageScore: number;
  maxScore: number;
  ruleHits: RuleHitMetric[];
  confusionMetrics: ConfusionMetrics | null;
}

export interface SimulationEventDiff {
  eventId: string;
  timestamp: string;
  actualLabel: string | null;
  championDecision: string | null;
  challengerDecision: string | null;
  championScore: number;
  challengerScore: number;
  championMatchedRules: string[];
  challengerMatchedRules: string[];
}

export interface SimulationReport {
  mandatorId: string;
  totalEvents: number;
  durationMicros: number;
  champion: ModelMetrics;
  challenger: ModelMetrics;
  decisionTransitions: Record<string, Record<string, number>>;
  changedEventCount: number;
  changedSamples: SimulationEventDiff[];
}
