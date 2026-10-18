import { ValidationResult } from './revision.models';

export type DiffChangeType = 'ADDED' | 'REMOVED' | 'MODIFIED' | 'UNCHANGED';

export interface FieldChange {
  fieldName: string;
  beforeValue: unknown;
  afterValue: unknown;
}

export interface RevisionEntryDiff {
  itemId: string;
  itemName: string;
  changeType: DiffChangeType;
  fieldChanges: FieldChange[];
  beforeSnapshot: unknown;
  afterSnapshot: unknown;
}

export interface RevisionSectionDiff {
  sectionName: string;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  unchangedCount: number;
  entries: RevisionEntryDiff[];
}

export interface RevisionImpactSummary {
  totalChanges: number;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  addedProfilingIndexes: string[][];
  removedProfilingIndexes: string[][];
  addedReferenceLists: string[];
  removedReferenceLists: string[];
  affectsLiveDecisions: boolean;
}

export interface RevisionDiffReport {
  baseRevisionId: string | null;
  baseVersion: number | null;
  targetRevisionId: string;
  targetVersion: number;
  modelKey: string;
  initialDeployment: boolean;
  hasChanges: boolean;
  impactSummary: RevisionImpactSummary;
  metadataChanges: FieldChange[];
  sections: RevisionSectionDiff[];
}

export interface PreGoLiveDiffResponse {
  diffReport: RevisionDiffReport;
  validationResult: ValidationResult;
  readyForGoLive: boolean;
  otherOpenChallengerIds: string[];
  warnings: string[];
}
