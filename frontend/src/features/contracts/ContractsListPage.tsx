import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  SlidersHorizontal,
  Columns3,
  ArrowUpDown,
  FileText,
  Paperclip,
} from 'lucide-react';
import { contractsApi, departmentsApi } from '../../api/domain.api';
import {
  Contract,
  ContractStatus,
  ContractType,
  Department,
  PaginationMeta,
} from '../../types';
import {
  CONFIDENTIALITY_STYLE,
  PRIORITY_STYLE,
  STATUS_STYLE,
  formatCurrency,
  formatDate,
} from '../../utils/formatters';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { ContractFormModal } from './ContractFormModal';

type ColumnKey =
  | 'contractNumber'
  | 'category'
  | 'department'
  | 'counterparty'
  | 'owner'
  | 'value'
  | 'effectiveDate'
  | 'expirationDate'
  | 'priority'
  | 'confidentiality'
  | 'status';

const ALL_COLUMNS: Array<{ key: ColumnKey; label: string }> = [
  { key: 'contractNumber', label: 'Reference #' },
  { key: 'category', label: 'Category' },
  { key: 'department', label: 'Department' },
  { key: 'counterparty', label: 'Counterparty' },
  { key: 'owner', label: 'Owner' },
  { key: 'value', label: 'Value' },
  { key: 'effectiveDate', label: 'Effective' },
  { key: 'expirationDate', label: 'Expiration' },
  { key: 'priority', label: 'Priority' },
  { key: 'confidentiality', label: 'Confidentiality' },
  { key: 'status', label: 'Status' },
];

export function ContractsListPage({ title = 'Contract Repository' }: { title?: string }) {
  const [searchParams] = useSearchParams();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [loading, setLoading] = useState(true);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [contractTypes, setContractTypes] = useState<ContractType[]>([]);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [departmentId, setDepartmentId] = useState('');
  const [contractTypeId, setContractTypeId] = useState('');
  const [status, setStatus] = useState<ContractStatus | ''>('');
  const [expirationFrom, setExpirationFrom] = useState('');
  const [expirationTo, setExpirationTo] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'createdAt' | 'contractValue' | 'expirationDate' | 'title'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [colsOpen, setColsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Set<ColumnKey>>(
    new Set(['contractNumber', 'category', 'department', 'counterparty', 'value', 'expirationDate', 'status'])
  );

  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const paramQ = searchParams.get('q');
    if (paramQ !== null) setQ(paramQ);
  }, [searchParams]);

  useEffect(() => {
    Promise.all([departmentsApi.list(), contractsApi.listTypes()]).then(([d, t]) => {
      setDepartments(d);
      setContractTypes(t);
    });
  }, []);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await contractsApi.list({
        page,
        limit: 15,
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(departmentId ? { departmentId } : {}),
        ...(contractTypeId ? { contractTypeId } : {}),
        ...(status ? { status } : {}),
        ...(expirationFrom ? { expirationFrom } : {}),
        ...(expirationTo ? { expirationTo } : {}),
        ...(includeArchived ? { includeArchived: 'true' } : {}),
        sortBy,
        sortOrder,
      });
      setContracts(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, q, departmentId, contractTypeId, status, expirationFrom, expirationTo, includeArchived, sortBy, sortOrder]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const toggleCol = (key: ColumnKey) => {
    setVisibleCols((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setQ('');
    setDepartmentId('');
    setContractTypeId('');
    setStatus('');
    setExpirationFrom('');
    setExpirationTo('');
    setIncludeArchived(false);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">
            Centralized, access-controlled repository across all departments and counterparties.
          </p>
        </div>
        <PermissionGate permission="contracts:create">
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> New Contract
          </Button>
        </PermissionGate>
      </div>

      {/* Toolbar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search by contract title, reference #, or counterparty..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ContractStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            {Object.entries(STATUS_STYLE).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <Button variant="outline" onClick={() => setFiltersOpen(!filtersOpen)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </Button>

          <div className="relative">
            <Button variant="outline" onClick={() => setColsOpen(!colsOpen)}>
              <Columns3 className="h-4 w-4" /> Columns
            </Button>
            {colsOpen && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-xl z-30">
                <div className="text-xs font-semibold text-slate-700 mb-2">Visible Columns</div>
                <div className="space-y-1.5">
                  {ALL_COLUMNS.map((col) => (
                    <label
                      key={col.key}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCols.has(col.key)}
                        onChange={() => toggleCol(col.key)}
                      />
                      {col.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {filtersOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 border-t border-slate-200 pt-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
              <select
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
              <select
                value={contractTypeId}
                onChange={(e) => {
                  setContractTypeId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="">All Categories</option>
                {contractTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Expiring From
              </label>
              <input
                type="date"
                value={expirationFrom}
                onChange={(e) => {
                  setExpirationFrom(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Expiring To</label>
              <input
                type="date"
                value={expirationTo}
                onChange={(e) => {
                  setExpirationTo(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex flex-col justify-between">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => {
                    setIncludeArchived(e.target.checked);
                    setPage(1);
                  }}
                />
                Include Archived
              </label>
              <button
                type="button"
                onClick={resetFilters}
                className="text-left text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* Data Table */}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : contracts.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No contracts match your criteria"
          description="Create a new contract record or broaden your repository search filters."
          action={
            <PermissionGate permission="contracts:create">
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Create First Contract
              </Button>
            </PermissionGate>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  {visibleCols.has('contractNumber') && <th className="px-4 py-3">Ref #</th>}
                  <th className="px-4 py-3">
                    <button
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                    >
                      Contract Title <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  {visibleCols.has('category') && <th className="px-4 py-3">Category</th>}
                  {visibleCols.has('department') && <th className="px-4 py-3">Department</th>}
                  {visibleCols.has('counterparty') && <th className="px-4 py-3">Counterparty</th>}
                  {visibleCols.has('owner') && <th className="px-4 py-3">Owner</th>}
                  {visibleCols.has('value') && (
                    <th className="px-4 py-3">
                      <button
                        onClick={() => toggleSort('contractValue')}
                        className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                      >
                        Value <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.has('effectiveDate') && <th className="px-4 py-3">Effective</th>}
                  {visibleCols.has('expirationDate') && (
                    <th className="px-4 py-3">
                      <button
                        onClick={() => toggleSort('expirationDate')}
                        className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                      >
                        Expiration <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.has('priority') && <th className="px-4 py-3">Priority</th>}
                  {visibleCols.has('confidentiality') && <th className="px-4 py-3">Class</th>}
                  {visibleCols.has('status') && <th className="px-4 py-3">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    {visibleCols.has('contractNumber') && (
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {c.contractNumber}
                      </td>
                    )}
                    <td className="px-4 py-3 min-w-[220px]">
                      <Link
                        to={`/contracts/${c.id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {c.title}
                      </Link>
                      {(c._count?.documents ?? 0) > 0 && (
                        <span className="ml-2 inline-flex items-center gap-0.5 text-[11px] text-slate-400">
                          <Paperclip className="h-3 w-3" />
                          {c._count?.documents}
                        </span>
                      )}
                    </td>
                    {visibleCols.has('category') && (
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {c.contractType.code}
                      </td>
                    )}
                    {visibleCols.has('department') && (
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {c.department.name}
                      </td>
                    )}
                    {visibleCols.has('counterparty') && (
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        <Link
                          to={`/counterparties/${c.counterparty.id}`}
                          className="hover:text-indigo-600 hover:underline"
                        >
                          {c.counterparty.name}
                        </Link>
                      </td>
                    )}
                    {visibleCols.has('owner') && (
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {c.owner.firstName} {c.owner.lastName}
                      </td>
                    )}
                    {visibleCols.has('value') && (
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(c.contractValue, c.currency)}
                      </td>
                    )}
                    {visibleCols.has('effectiveDate') && (
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(c.effectiveDate)}
                      </td>
                    )}
                    {visibleCols.has('expirationDate') && (
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(c.expirationDate)}
                      </td>
                    )}
                    {visibleCols.has('priority') && (
                      <td className="px-4 py-3">
                        <Badge className={PRIORITY_STYLE[c.priority]}>{c.priority}</Badge>
                      </td>
                    )}
                    {visibleCols.has('confidentiality') && (
                      <td className="px-4 py-3">
                        <Badge className={CONFIDENTIALITY_STYLE[c.confidentiality]}>
                          {c.confidentiality}
                        </Badge>
                      </td>
                    )}
                    {visibleCols.has('status') && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge className={STATUS_STYLE[c.status].badgeClass}>
                          {STATUS_STYLE[c.status].label}
                        </Badge>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </Card>
      )}

      <ContractFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadContracts()}
      />
    </div>
  );
}
