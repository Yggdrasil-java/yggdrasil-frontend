export type LogicalOperator = 'AND' | 'OR' | 'NOT';

export interface ConditionGroup {
  type: 'GROUP';
  operator: LogicalOperator;
  children: ConditionNode[];
}

export interface ConditionLeaf {
  type: 'CONDITION';
  field: string;
  operator: string;
  value?: unknown;
  valueField?: string | null;
  valueFactor?: number | null;
}

export type ConditionNode = ConditionGroup | ConditionLeaf;

export function createDefaultConditionLeaf(field = 'amount', operator = 'GREATER_THAN', value: unknown = 1000): ConditionLeaf {
  return {
    type: 'CONDITION',
    field,
    operator,
    value,
    valueField: null,
    valueFactor: null,
  };
}

export function createDefaultConditionGroup(operator: LogicalOperator = 'AND'): ConditionGroup {
  return {
    type: 'GROUP',
    operator,
    children: [createDefaultConditionLeaf()],
  };
}
