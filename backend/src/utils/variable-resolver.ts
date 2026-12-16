export interface SmartVariableDefinition {
  key: string;
  label: string;
  category: 'organization' | 'counterparty' | 'contract';
  valueType: 'text' | 'currency' | 'number' | 'date';
  sampleValue: string;
}

export const SMART_VARIABLE_CATALOG: SmartVariableDefinition[] = [
  { key: 'organization.name', label: 'Organization Name', category: 'organization', valueType: 'text', sampleValue: 'Acme Enterprise Corp' },
  { key: 'organization.legal_name', label: 'Organization Legal Name', category: 'organization', valueType: 'text', sampleValue: 'Acme Enterprise Corporation Inc.' },
  { key: 'organization.address', label: 'Organization Address', category: 'organization', valueType: 'text', sampleValue: '500 Market Street, San Francisco, CA' },
  { key: 'organization.tax_id', label: 'Organization Tax ID', category: 'organization', valueType: 'text', sampleValue: 'US-EIN-94-3829104' },
  { key: 'counterparty.legal_name', label: 'Counterparty Legal Name', category: 'counterparty', valueType: 'text', sampleValue: 'CloudScale Infrastructure Inc.' },
  { key: 'counterparty.address', label: 'Counterparty Address', category: 'counterparty', valueType: 'text', sampleValue: '400 Terry Ave N, Seattle, WA' },
  { key: 'counterparty.contact_person', label: 'Counterparty Contact', category: 'counterparty', valueType: 'text', sampleValue: 'Rachel Kim' },
  { key: 'counterparty.email', label: 'Counterparty Email', category: 'counterparty', valueType: 'text', sampleValue: 'contracts@cloudscale.io' },
  { key: 'counterparty.tax_id', label: 'Counterparty Tax ID', category: 'counterparty', valueType: 'text', sampleValue: 'US-91-4421902' },
  { key: 'contract.title', label: 'Contract Title', category: 'contract', valueType: 'text', sampleValue: 'Enterprise Master Service Agreement' },
  { key: 'contract.reference_number', label: 'Contract Reference #', category: 'contract', valueType: 'text', sampleValue: 'ACME-2026-0001' },
  { key: 'contract.effective_date', label: 'Effective Date', category: 'contract', valueType: 'date', sampleValue: '2026-01-15' },
  { key: 'contract.expiration_date', label: 'Expiration Date', category: 'contract', valueType: 'date', sampleValue: '2027-01-14' },
  { key: 'contract.signing_date', label: 'Signing Date', category: 'contract', valueType: 'date', sampleValue: '2026-01-10' },
  { key: 'contract.contract_value', label: 'Contract Value', category: 'contract', valueType: 'currency', sampleValue: '150,000.00' },
  { key: 'contract.currency', label: 'Currency', category: 'contract', valueType: 'text', sampleValue: 'USD' },
  { key: 'contract.payment_terms', label: 'Payment Terms', category: 'contract', valueType: 'text', sampleValue: 'Net 30' },
  { key: 'contract.governing_law', label: 'Governing Law', category: 'contract', valueType: 'text', sampleValue: 'State of Delaware, USA' },
];

export function buildContractVariableMap(input: {
  organization?: {
    name?: string | null;
    legalName?: string | null;
    address?: string | null;
    taxId?: string | null;
  } | null;
  counterparty?: {
    name?: string | null;
    address?: string | null;
    contactPerson?: string | null;
    email?: string | null;
    taxId?: string | null;
  } | null;
  contract?: {
    title?: string | null;
    contractNumber?: string | null;
    effectiveDate?: Date | string | null;
    expirationDate?: Date | string | null;
    signingDate?: Date | string | null;
    contractValue?: unknown;
    currency?: string | null;
  } | null;
  overrides?: Record<string, unknown>;
}): Record<string, string> {
  const fmtDate = (d: Date | string | null | undefined) => {
    if (!d) return '';
    const parsed = typeof d === 'string' ? new Date(d) : d;
    return Number.isNaN(parsed.getTime()) ? String(d) : parsed.toISOString().slice(0, 10);
  };

  const fmtVal = (v: unknown) => {
    if (v === null || v === undefined || v === '') return '';
    const num = Number(v);
    return Number.isFinite(num)
      ? num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : String(v);
  };

  const map: Record<string, string> = {
    'organization.name': input.organization?.name || '',
    'organization.legal_name': input.organization?.legalName || input.organization?.name || '',
    'organization.address': input.organization?.address || '',
    'organization.tax_id': input.organization?.taxId || '',
    'counterparty.legal_name': input.counterparty?.name || '',
    'counterparty.address': input.counterparty?.address || '',
    'counterparty.contact_person': input.counterparty?.contactPerson || '',
    'counterparty.email': input.counterparty?.email || '',
    'counterparty.tax_id': input.counterparty?.taxId || '',
    'contract.title': input.contract?.title || '',
    'contract.reference_number': input.contract?.contractNumber || '',
    'contract.effective_date': fmtDate(input.contract?.effectiveDate),
    'contract.expiration_date': fmtDate(input.contract?.expirationDate),
    'contract.signing_date': fmtDate(input.contract?.signingDate),
    'contract.contract_value': fmtVal(input.contract?.contractValue),
    'contract.currency': input.contract?.currency || 'USD',
    'contract.payment_terms': 'Net 30',
    'contract.governing_law': 'Delaware, USA',
  };

  if (input.overrides) {
    for (const [k, v] of Object.entries(input.overrides)) {
      if (v !== undefined && v !== null) {
        map[k] = String(v);
      }
    }
  }

  return map;
}

export function interpolateVariablesInText(
  text: string,
  variables: Record<string, unknown>
): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key) => {
    if (key in variables && variables[key] !== undefined && variables[key] !== null && variables[key] !== '') {
      return String(variables[key]);
    }
    return match;
  });
}

/**
 * Recursively walks a ProseMirror/Tiptap JSON AST, interpolating {{variable}} tokens
 * in text nodes and filtering conditional blocks when evaluation returns false.
 */
export function resolveProseMirrorDocument(
  doc: any,
  variables: Record<string, unknown>,
  conditionsByBlockKey?: Record<string, boolean>
): any {
  if (!doc || typeof doc !== 'object') return doc;

  if (Array.isArray(doc)) {
    return doc
      .map((item) => resolveProseMirrorDocument(item, variables, conditionsByBlockKey))
      .filter((item) => item !== null);
  }

  const blockKey = doc.attrs?.conditionKey;
  if (blockKey && conditionsByBlockKey && conditionsByBlockKey[blockKey] === false) {
    return null;
  }

  const cloned: Record<string, any> = { ...doc };
  if (typeof cloned.text === 'string') {
    cloned.text = interpolateVariablesInText(cloned.text, variables);
  }
  if (Array.isArray(cloned.content)) {
    cloned.content = resolveProseMirrorDocument(cloned.content, variables, conditionsByBlockKey);
  }
  return cloned;
}
