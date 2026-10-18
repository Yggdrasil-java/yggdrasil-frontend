import { CacheStatistics } from './metadata.models';

export interface LatencyPercentiles {
  sampleCount: number;
  averageMicros: number;
  p50Micros: number;
  p95Micros: number;
  p99Micros: number;
  maximumMicros: number;
}

export interface JvmRuntimeMetrics {
  javaVersion: string;
  uptimeSeconds: number;
  availableProcessors: number;
  heapUsedMegabytes: number;
  heapCommittedMegabytes: number;
  heapMaximumMegabytes: number;
  heapUsagePercent: number;
  nonHeapUsedMegabytes: number;
  liveThreadCount: number;
  daemonThreadCount: number;
  virtualThreadsEnabled: boolean;
  garbageCollectionCount: number;
  garbageCollectionTimeMillis: number;
  processCpuLoadPercent: number;
  systemCpuLoadPercent: number;
}

export interface ThroughputBucketMetrics {
  bucketStart: string;
  evaluations: number;
  alerts: number;
  errors: number;
  averageLatencyMicros: number;
}

export interface RulePerformanceMetrics {
  mandatorId: string;
  ruleId: string;
  ruleName: string;
  matchedCount: number;
  shadowMatchedCount: number;
  evaluatedCount: number;
  hitRatePercent: number;
  averageDurationMicros: number;
}

export interface MandatorRuntimeMetrics {
  mandatorId: string;
  totalEvaluations: number;
  alertCount: number;
  errorCount: number;
  decisionCounts: Record<string, number>;
  latency: LatencyPercentiles;
  lastEvaluatedAt: string | null;
}

export interface ScaleRuntimeMetrics {
  asyncWriteBehindEnabled: boolean;
  slaMaxEvaluationMillis: number;
  slaBreachCount: number;
  pendingEventArchiveWrites: number;
  pendingAuditWrites: number;
  writeBehindBackpressureFallbacks: number;
  redisEventReplicationActive: boolean;
  replicatedEventsPublished: number;
  replicatedEventsReceived: number;
  shadowEvaluationsTotal: number;
  shadowDivergencesTotal: number;
  shadowDivergenceRatePercent: number;
  webhookDeliveriesTotal: number;
  webhookPendingOutboxCount: number;
  webhookDeadLetterCount: number;
}

export interface BackendObservabilitySnapshot {
  capturedAt: string;
  status: string;
  databaseProvider: string;
  cacheProvider: string;
  auditTracePolicy: string;
  loadedChampionsInL1: number;
  cacheStatistics: CacheStatistics;
  jvm: JvmRuntimeMetrics;
  scale?: ScaleRuntimeMetrics;
  totalEvaluations: number;
  totalAlerts: number;
  totalErrors: number;
  evaluationsPerMinute: number;
  errorRatePercent: number;
  globalLatency: LatencyPercentiles;
  decisionCounts: Record<string, number>;
  timeline: ThroughputBucketMetrics[];
  topRules: RulePerformanceMetrics[];
  mandators: MandatorRuntimeMetrics[];
}
