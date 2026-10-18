import { ConditionNode } from './condition.models';
import { EvaluationResult } from './evaluation.models';

export interface EventRecord {
  eventId: string;
  mandatorId: string;
  timestamp: string;
  facts: Record<string, unknown>;
  actualLabel?: string | null;
}

export interface SearchAggregation {
  name: string;
  function: string;
  field?: string | null;
}

export interface EventQuery {
  mandatorId?: string | null;
  fromInclusive?: string | null;
  toInclusive?: string | null;
  actualLabel?: string | null;
  filter?: ConditionNode | null;
  aggregations?: SearchAggregation[];
  facetFields?: string[];
  sortDirection?: 'ASCENDING' | 'DESCENDING';
  offset?: number;
  limit?: number;
}

export interface EventPage {
  items: EventRecord[];
  totalMatched: number;
  offset: number;
  limit: number;
  aggregations: Record<string, unknown>;
  facets: Record<string, Record<string, number>>;
}

export interface EvaluationAuditEntry {
  id: number;
  eventId: string;
  mandatorId: string;
  revisionId: string;
  revisionKey: string;
  revisionVersion: number;
  decision: string | null;
  score: number;
  reasonCodes: string[];
  durationMicros: number;
  evaluatedAt: string;
  hasTrace: boolean;
}

export interface EvaluationAuditDetail {
  entry: EvaluationAuditEntry;
  evaluationResult: EvaluationResult | null;
}

export interface MandatorDecisionSummary {
  mandatorId: string;
  totalEvaluations: number;
  averageDurationMicros: number;
  decisionCounts: Record<string, number>;
}

export interface IngestResponse {
  mandatorId: string;
  recordedCount: number;
}
