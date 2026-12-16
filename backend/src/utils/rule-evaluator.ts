export type RuleOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'in'
  | 'not_in'
  | 'is_empty'
  | 'is_not_empty';

export interface LeafCondition {
  field: string;
  operator: RuleOperator;
  value?: unknown;
}

export interface GroupCondition {
  logic: 'AND' | 'OR';
  rules: Array<LeafCondition | GroupCondition>;
}

export type RuleNode = LeafCondition | GroupCondition;

function getPathValue(data: Record<string, unknown>, path: string): unknown {
  if (path in data) return data[path];
  return path.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object' && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, data);
}

function isGroupCondition(node: RuleNode): node is GroupCondition {
  return 'logic' in node && Array.isArray((node as GroupCondition).rules);
}

/**
 * Safe declarative rule engine supporting nested AND/OR condition groups.
 * Never evaluates arbitrary expressions or user-supplied JavaScript.
 */
export function evaluateRule(
  rule: RuleNode | null | undefined,
  context: Record<string, unknown>
): boolean {
  if (!rule) return true;

  if (isGroupCondition(rule)) {
    if (rule.rules.length === 0) return true;
    return rule.logic === 'OR'
      ? rule.rules.some((r) => evaluateRule(r, context))
      : rule.rules.every((r) => evaluateRule(r, context));
  }

  const actual = getPathValue(context, rule.field);
  const expected = rule.value;

  switch (rule.operator) {
    case 'eq':
      return String(actual ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
    case 'neq':
      return String(actual ?? '').toLowerCase() !== String(expected ?? '').toLowerCase();
    case 'gt': {
      const a = Number(actual);
      const b = Number(expected);
      return Number.isFinite(a) && Number.isFinite(b) && a > b;
    }
    case 'gte': {
      const a = Number(actual);
      const b = Number(expected);
      return Number.isFinite(a) && Number.isFinite(b) && a >= b;
    }
    case 'lt': {
      const a = Number(actual);
      const b = Number(expected);
      return Number.isFinite(a) && Number.isFinite(b) && a < b;
    }
    case 'lte': {
      const a = Number(actual);
      const b = Number(expected);
      return Number.isFinite(a) && Number.isFinite(b) && a <= b;
    }
    case 'contains':
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'in': {
      const list = Array.isArray(expected) ? expected.map((v) => String(v).toLowerCase()) : [];
      return list.includes(String(actual ?? '').toLowerCase());
    }
    case 'not_in': {
      const list = Array.isArray(expected) ? expected.map((v) => String(v).toLowerCase()) : [];
      return !list.includes(String(actual ?? '').toLowerCase());
    }
    case 'is_empty':
      return actual === undefined || actual === null || String(actual).trim() === '';
    case 'is_not_empty':
      return actual !== undefined && actual !== null && String(actual).trim() !== '';
    default:
      return false;
  }
}
