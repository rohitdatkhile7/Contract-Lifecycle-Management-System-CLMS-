import { useEffect, useState } from 'react';
import { counterpartiesApi, departmentsApi, usersApi } from '../../api/domain.api';
import { Counterparty, Department, RequestFormField, UserSummary } from '../../types';

export function evaluateRuleClient(rule: any, values: Record<string, any>): boolean {
  if (!rule) return true;
  if ('logic' in rule && Array.isArray(rule.rules)) {
    if (rule.rules.length === 0) return true;
    return rule.logic === 'OR'
      ? rule.rules.some((r: any) => evaluateRuleClient(r, values))
      : rule.rules.every((r: any) => evaluateRuleClient(r, values));
  }
  const actual = values[rule.field];
  const expected = rule.value;
  switch (rule.operator) {
    case 'eq':
      return String(actual ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
    case 'neq':
      return String(actual ?? '').toLowerCase() !== String(expected ?? '').toLowerCase();
    case 'gt':
      return Number(actual) > Number(expected);
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'contains':
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'is_empty':
      return actual === undefined || actual === null || String(actual).trim() === '';
    case 'is_not_empty':
      return actual !== undefined && actual !== null && String(actual).trim() !== '';
    default:
      return true;
  }
}

export function DynamicFormRenderer({
  fields,
  values,
  onChange,
  readOnly = false,
  errors = {},
}: {
  fields: RequestFormField[];
  values: Record<string, any>;
  onChange: (next: Record<string, any>) => void;
  readOnly?: boolean;
  errors?: Record<string, string>;
}) {
  const [counterparties, setCounterparties] = useState<Counterparty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);

  useEffect(() => {
    const needsCp = fields.some((f) => f.fieldType === 'COUNTERPARTY_SELECTOR');
    const needsDept = fields.some((f) => f.fieldType === 'DEPARTMENT_SELECTOR');
    const needsUser = fields.some((f) => f.fieldType === 'USER_SELECTOR');

    if (needsCp) counterpartiesApi.list({ limit: 100 }).then((r) => setCounterparties(r.data));
    if (needsDept) departmentsApi.list().then(setDepartments);
    if (needsUser) usersApi.list({ limit: 100 }).then((r) => setUsers(r.data)).catch(() => {});
  }, [fields]);

  const setVal = (key: string, val: any) => {
    onChange({ ...values, [key]: val });
  };

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const visible = evaluateRuleClient(field.visibilityRule, values);
        if (!visible) return null;

        const val = values[field.fieldKey] ?? field.defaultValue ?? '';
        const disabled = readOnly || field.isReadOnly;
        const err = errors[field.fieldKey];

        return (
          <div key={field.fieldKey}>
            <label className="block text-xs font-medium text-secondary mb-1">
              {field.label} {field.isRequired && <span className="text-danger">*</span>}
            </label>
            {field.description && (
              <p className="text-[11px] text-muted mb-1.5">{field.description}</p>
            )}

            {field.fieldType === 'LONG_TEXT' || field.fieldType === 'ADDRESS' ? (
              <textarea
                rows={3}
                disabled={disabled}
                value={val}
                placeholder={field.placeholder || ''}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
              />
            ) : field.fieldType === 'DROPDOWN' ? (
              <select
                disabled={disabled}
                value={val}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
              >
                <option value="">Select...</option>
                {(field.options || []).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : field.fieldType === 'MULTI_SELECT' ? (
              <div className="flex flex-wrap gap-2">
                {(field.options || []).map((opt) => {
                  const arr: string[] = Array.isArray(val) ? val : [];
                  const checked = arr.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-elevated/60 px-2.5 py-1.5 text-xs text-primary cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={checked}
                        onChange={() =>
                          setVal(
                            field.fieldKey,
                            checked ? arr.filter((v) => v !== opt.value) : [...arr, opt.value]
                          )
                        }
                        className="accent-[var(--accent-primary)]"
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
            ) : field.fieldType === 'RADIO' ? (
              <div className="flex flex-wrap gap-4">
                {(field.options || []).map((opt) => (
                  <label
                    key={opt.value}
                    className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer"
                  >
                    <input
                      type="radio"
                      name={field.fieldKey}
                      disabled={disabled}
                      checked={val === opt.value}
                      onChange={() => setVal(field.fieldKey, opt.value)}
                      className="accent-[var(--accent-primary)]"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            ) : field.fieldType === 'CHECKBOX' ? (
              <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={Boolean(val)}
                  onChange={(e) => setVal(field.fieldKey, e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                {field.placeholder || 'Yes / Confirmed'}
              </label>
            ) : field.fieldType === 'COUNTERPARTY_SELECTOR' ? (
              <select
                disabled={disabled}
                value={val}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
              >
                <option value="">Select Counterparty...</option>
                {counterparties.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : field.fieldType === 'DEPARTMENT_SELECTOR' ? (
              <select
                disabled={disabled}
                value={val}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
              >
                <option value="">Select Department...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            ) : field.fieldType === 'USER_SELECTOR' ? (
              <select
                disabled={disabled}
                value={val}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
              >
                <option value="">Select User...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={
                  field.fieldType === 'NUMBER' || field.fieldType === 'CURRENCY'
                    ? 'number'
                    : field.fieldType === 'DATE'
                      ? 'date'
                      : field.fieldType === 'EMAIL'
                        ? 'email'
                        : 'text'
                }
                disabled={disabled}
                value={val}
                placeholder={field.placeholder || ''}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm disabled:opacity-60"
              />
            )}

            {err && <p className="mt-1 text-xs text-danger">{err}</p>}
          </div>
        );
      })}
    </div>
  );
}
