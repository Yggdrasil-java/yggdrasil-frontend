import { ConditionNode, createDefaultConditionLeaf } from './condition.models';
import { DecisionDefinition } from './metadata.models';

export type RevisionStatus = 'CHAMPION' | 'CHALLENGER' | 'PENDING_APPROVAL' | 'ARCHIVED';
export type RuleMode = 'ACTIVE' | 'SHADOW' | 'DISABLED';

export interface AttributeDefinition {
  name: string;
  label: string;
  type: string;
  description: string | null;
  required: boolean;
  allowedValues: string[];
}

export interface CounterDefinition {
  name: string;
  description: string | null;
  indexFields: string[];
  valueField: string | null;
  aggregation: string;
  windowSeconds: number;
  includeCurrentEvent: boolean;
  filter: ConditionNode | null;
}

export interface PrecedentDefinition {
  name: string;
  description: string | null;
  indexFields: string[];
  targetField: string | null;
  operation: string;
  maxLookbackSeconds: number | null;
  filter: ConditionNode | null;
}

export interface RuleDefinition {
  id: string;
  name: string;
  description: string | null;
  priority: number;
  mode: RuleMode;
  validFrom: string | null;
  validUntil: string | null;
  condition: ConditionNode;
  score: number | null;
  scoreMode: string;
  decision: string | null;
  reasonCodes: string[];
  output: Record<string, unknown>;
}

export interface FinalRuleDefinition {
  id: string;
  name: string;
  description: string | null;
  priority: number;
  enabled: boolean;
  validFrom: string | null;
  validUntil: string | null;
  condition: ConditionNode;
  decision: string | null;
  reasonCodes: string[];
  output: Record<string, unknown>;
}

export interface ModelRevision {
  id: string;
  mandatorId: string;
  key: string;
  name: string;
  description: string | null;
  version: number;
  status: RevisionStatus;
  executionStrategy: string;
  attributes: AttributeDefinition[];
  decisions: DecisionDefinition[];
  defaultDecision: string | null;
  counters: CounterDefinition[];
  precedents: PrecedentDefinition[];
  rules: RuleDefinition[];
  finalRules: FinalRuleDefinition[];
  defaultOutput: Record<string, unknown>;
}

export interface ValidationError {
  path: string;
  message: string;
}

export interface ValidationResult {
  errors: ValidationError[];
  valid?: boolean;
}

export interface PromotionResult {
  newChampion: ModelRevision;
  archivedChampion: ModelRevision | null;
}

export interface GovernanceAuditEntry {
  id: number;
  mandatorId: string;
  action: string;
  revisionId: string;
  previousChampionId: string | null;
  details: string | null;
  createdAt: string;
}

export interface PromotionRequest {
  id: string;
  mandatorId: string;
  revisionId: string;
  modelKey: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedBy: string;
  requestedAt: string;
  requestComment: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
}

export function isRevisionEditable(revision: ModelRevision | null): boolean {
  return revision?.status === 'CHALLENGER';
}

export function createStarterRevisionDraft(mandatorId: string, key: string, name: string, decisions: DecisionDefinition[]): ModelRevision {
  return {
    id: '',
    mandatorId,
    key,
    name,
    description: 'Novo modelo criado via Yggdrasil Studio',
    version: 1,
    status: 'CHALLENGER',
    executionStrategy: 'ALL_MATCHES',
    attributes: [
      { name: 'amount', label: 'Valor', type: 'NUMBER', description: null, required: true, allowedValues: [] },
      { name: 'country', label: 'País', type: 'STRING', description: null, required: false, allowedValues: [] },
    ],
    decisions,
    defaultDecision: decisions[0]?.code ?? 'APPROVE',
    counters: [],
    precedents: [],
    rules: [
      {
        id: 'high-value-rule',
        name: 'Alto Valor',
        description: null,
        priority: 100,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 3000),
        score: 50,
        scoreMode: 'ADD',
        decision: 'REVIEW',
        reasonCodes: ['HIGH_VALUE'],
        output: {},
      },
    ],
    finalRules: [
      {
        id: 'final-decline',
        name: 'Bloquear Score >= 80',
        description: null,
        priority: 100,
        enabled: true,
        validFrom: null,
        validUntil: null,
        condition: createDefaultConditionLeaf('_score', 'GREATER_THAN_OR_EQUALS', 80),
        decision: 'DECLINE',
        reasonCodes: ['SCORE_THRESHOLD'],
        output: {},
      },
    ],
    defaultOutput: {},
  };
}
