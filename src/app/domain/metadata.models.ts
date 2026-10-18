export interface DecisionDefinition {
  code: string;
  label: string;
  severity: number;
  color: string;
}

export interface OperatorMetadata {
  code: string;
  category: string;
  expectedValueKind: string;
  requiresValue: boolean;
}

export interface EngineMetadata {
  operators: OperatorMetadata[];
  operatorCategories: string[];
  expectedValueKinds: string[];
  attributeTypeOperators: Record<string, string[]>;
  logicalOperators: string[];
  counterAggregations: string[];
  precedentOperations: string[];
  ruleModes: string[];
  scoreModes: string[];
  executionStrategies: string[];
  revisionStatuses: string[];
  traceLevels: string[];
  sortDirections: string[];
  defaultFraudDecisions: DecisionDefinition[];
}

export interface CacheStatistics {
  provider: string;
  hits: number;
  misses: number;
  puts: number;
  evictions: number;
  entryCount: number;
  hitRatio: number;
}

export interface StorageStatus {
  databaseProvider: string;
  cacheProvider: string;
  cacheStatistics: CacheStatistics;
}
