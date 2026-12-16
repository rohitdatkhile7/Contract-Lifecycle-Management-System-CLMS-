import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Plus,
  Search,
  SlidersHorizontal,
  Columns3,
  ArrowUpDown,
  FileText,
  Paperclip,
  Archive,
  AlertCircle,
  X,
} from 'lucide-react';
import { contractsApi, departmentsApi } from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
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
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { TableSkeleton } from '../../components/skeletons';
import { LoadingOverlay } from '../../components/loaders';
import { ExpandableSection, SlideIn } from '../../components/motion';
import { dropdownVariants } from '../../design-system/motion';
import { usePageLoading } from '../../hooks/usePageLoading';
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
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const { initialLoading, isRefreshing, error, runLoad } = usePageLoading(true);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [contractTypes, setContractTypes] = useState<ContractType[]>([]);

  const [qInput, setQInput] = useState(searchParams.get('q') || '');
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

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkArchiveConfirm, setBulkArchiveConfirm] = useState(false);
  const [bulkWorking, setBulkWorking] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const paramQ = searchParams.get('q');
    if (paramQ !== null) {
      setQInput(paramQ);
      setQ(paramQ);
    }
    if (searchParams.get('new') === '1') {
      setModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      if (qInput !== q) {
        setQ(qInput);
        setPage(1);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [qInput, q]);

  useEffect(() => {
    Promise.all([departmentsApi.list(), contractsApi.listTypes()]).then(([d, t]) => {
      setDepartments(d);
      setContractTypes(t);
    });
  }, []);

  const loadContracts = useCallback(async () => {
    await runLoad(
      async () => {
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
        setSelectedIds(new Set());
      },
      (err) => getApiErrorMessage(err, 'Failed to load contracts')
    );
  }, [page, q, departmentId, contractTypeId, status, expirationFrom, expirationTo, includeArchived, sortBy, sortOrder, runLoad]);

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
    setQInput('');
    setQ('');
    setDepartmentId('');
    setContractTypeId('');
    setStatus('');
    setExpirationFrom('');
    setExpirationTo('');
    setIncludeArchived(false);
    setPage(1);
  };

  const allOnPageSelected =
    contracts.length > 0 && contracts.every((c) => selectedIds.has(c.id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(contracts.map((c) => c.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const archivableSelection = contracts.filter(
    (c) => selectedIds.has(c.id) && c.status !== 'ARCHIVED'
  );

  const handleBulkArchive = async () => {
    if (archivableSelection.length === 0) return;
    setBulkWorking(true);
    let succeeded = 0;
    let failed = 0;
    for (const item of archivableSelection) {
      try {
        await contractsApi.archive(item.id, 'Bulk archived from repository');
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
    setBulkWorking(false);
    setBulkArchiveConfirm(false);
    dispatch(
      pushToast({
        type: failed > 0 ? 'info' : 'success',
        title: `Archived ${succeeded} contract${succeeded === 1 ? '' : 's'}`,
        ...(failed > 0 ? { description: `${failed} contract(s) could not be archived.` } : {}),
      })
    );
    loadContracts();
  };

  const activeFiltersCount = [
    departmentId,
    contractTypeId,
    status,
    expirationFrom,
    expirationTo,
    includeArchived ? '1' : '',
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        subtitle="Centralized, access-controlled repository across departments and counterparties."
        actions={
          <PermissionGate permission="contracts:create">
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> New Contract
            </Button>
          </PermissionGate>
        }
      />

      {/* Search & Filter Toolbar */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Search by title, reference #, or counterparty..."
              className="w-full rounded-lg border py-1.5 pl-8.5 pr-3 text-sm"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ContractStatus | '');
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            {Object.entries(STATUS_STYLE).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <Button
            variant={filtersOpen || activeFiltersCount > 0 ? 'secondary' : 'outline'}
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
          </Button>

          <div className="relative">
            <Button variant="outline" onClick={() => setColsOpen(!colsOpen)}>
              <Columns3 className="h-3.5 w-3.5" /> Columns
            </Button>
            <AnimatePresence>
              {colsOpen && (
                <motion.div
                  variants={dropdownVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="absolute right-0 mt-2 w-52 rounded-xl border border-strong bg-surface p-3 shadow-2xl z-30"
                >
                  <div className="text-[11px] font-medium uppercase tracking-wider text-muted mb-2">
                    Visible Columns
                  </div>
                  <div className="space-y-1.5">
                    {ALL_COLUMNS.map((col) => (
                      <label
                        key={col.key}
                        className="flex items-center gap-2 text-xs text-primary cursor-pointer hover:text-accent"
                      >
                        <input
                          type="checkbox"
                          checked={visibleCols.has(col.key)}
                          onChange={() => toggleCol(col.key)}
                          className="accent-[var(--accent-primary)]"
                        />
                        {col.label}
                      </label>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <ExpandableSection open={filtersOpen}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 border-t border-subtle pt-3">
            <div>
              <label className="block text-[11px] font-medium text-secondary mb-1">Department</label>
              <select
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm"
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
              <label className="block text-[11px] font-medium text-secondary mb-1">Category</label>
              <select
                value={contractTypeId}
                onChange={(e) => {
                  setContractTypeId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm"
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
              <label className="block text-[11px] font-medium text-secondary mb-1">
                Expiring From
              </label>
              <input
                type="date"
                value={expirationFrom}
                onChange={(e) => {
                  setExpirationFrom(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary mb-1">Expiring To</label>
              <input
                type="date"
                value={expirationTo}
                onChange={(e) => {
                  setExpirationTo(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm tabular-nums"
              />
            </div>
            <div className="flex flex-col justify-between">
              <label className="flex items-center gap-2 text-xs font-medium text-primary pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => {
                    setIncludeArchived(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-[var(--accent-primary)]"
                />
                Include Archived
              </label>
              <button
                type="button"
                onClick={resetFilters}
                className="text-left text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          </div>
        </ExpandableSection>
      </Card>

      {/* Bulk Selection Bar */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <SlideIn direction="down">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-primary">
                <span className="tabular-nums">{selectedIds.size}</span> contract
                {selectedIds.size === 1 ? '' : 's'} selected
              </div>
              <div className="flex items-center gap-2">
                <PermissionGate permission="contracts:archive">
                  {archivableSelection.length > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setBulkArchiveConfirm(true)}
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive ({archivableSelection.length})
                    </Button>
                  )}
                </PermissionGate>
                <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
                  <X className="h-3.5 w-3.5" /> Clear
                </Button>
              </div>
            </div>
          </SlideIn>
        )}
      </AnimatePresence>

      {/* Error / Loading / Empty / Data Table */}
      {error && contracts.length === 0 ? (
        <Card className="p-8 text-center">
          <AlertCircle className="mx-auto h-7 w-7 text-danger mb-2" />
          <div className="text-sm font-medium text-primary">{error}</div>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadContracts}>
            Retry
          </Button>
        </Card>
      ) : initialLoading ? (
        <TableSkeleton rows={8} columns={6} />
      ) : contracts.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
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
        <LoadingOverlay loading={isRefreshing}>
          <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-subtle bg-elevated/60 text-[11px] font-medium uppercase tracking-wider text-muted">
                <tr>
                  <th className="w-10 px-3.5 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Select all contracts on page"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAll}
                      className="accent-[var(--accent-primary)] cursor-pointer"
                    />
                  </th>
                  {visibleCols.has('contractNumber') && <th className="px-3.5 py-2.5">Ref #</th>}
                  <th className="px-3.5 py-2.5">
                    <button
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
                    >
                      Contract Title <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  {visibleCols.has('category') && <th className="px-3.5 py-2.5">Category</th>}
                  {visibleCols.has('department') && <th className="px-3.5 py-2.5">Department</th>}
                  {visibleCols.has('counterparty') && <th className="px-3.5 py-2.5">Counterparty</th>}
                  {visibleCols.has('owner') && <th className="px-3.5 py-2.5">Owner</th>}
                  {visibleCols.has('value') && (
                    <th className="px-3.5 py-2.5">
                      <button
                        onClick={() => toggleSort('contractValue')}
                        className="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
                      >
                        Value <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.has('effectiveDate') && <th className="px-3.5 py-2.5">Effective</th>}
                  {visibleCols.has('expirationDate') && (
                    <th className="px-3.5 py-2.5">
                      <button
                        onClick={() => toggleSort('expirationDate')}
                        className="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
                      >
                        Expiration <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.has('priority') && <th className="px-3.5 py-2.5">Priority</th>}
                  {visibleCols.has('confidentiality') && <th className="px-3.5 py-2.5">Class</th>}
                  {visibleCols.has('status') && <th className="px-3.5 py-2.5">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {contracts.map((c) => {
                  const isSelected = selectedIds.has(c.id);
                  return (
                    <tr
                      key={c.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-accent-soft/35' : 'hover:bg-hover/60'
                      }`}
                    >
                      <td className="px-3.5 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${c.title}`}
                          checked={isSelected}
                          onChange={() => toggleRow(c.id)}
                          className="accent-[var(--accent-primary)] cursor-pointer"
                        />
                      </td>
                      {visibleCols.has('contractNumber') && (
                        <td className="px-3.5 py-2.5 font-mono text-xs text-secondary whitespace-nowrap tabular-nums">
                          {c.contractNumber}
                        </td>
                      )}
                      <td className="px-3.5 py-2.5 min-w-[220px]">
                        <Link
                          to={`/contracts/${c.id}`}
                          className="font-medium text-primary hover:text-accent transition-colors"
                        >
                          {c.title}
                        </Link>
                        {(c._count?.documents ?? 0) > 0 && (
                          <span className="ml-2 inline-flex items-center gap-0.5 text-[11px] text-muted tabular-nums">
                            <Paperclip className="h-3 w-3" />
                            {c._count?.documents}
                          </span>
                        )}
                      </td>
                      {visibleCols.has('category') && (
                        <td className="px-3.5 py-2.5 text-xs text-secondary whitespace-nowrap">
                          {c.contractType.code}
                        </td>
                      )}
                      {visibleCols.has('department') && (
                        <td className="px-3.5 py-2.5 text-xs text-secondary whitespace-nowrap">
                          {c.department.name}
                        </td>
                      )}
                      {visibleCols.has('counterparty') && (
                        <td className="px-3.5 py-2.5 text-secondary whitespace-nowrap">
                          <Link
                            to={`/counterparties/${c.counterparty.id}`}
                            className="hover:text-accent hover:underline"
                          >
                            {c.counterparty.name}
                          </Link>
                        </td>
                      )}
                      {visibleCols.has('owner') && (
                        <td className="px-3.5 py-2.5 text-xs text-secondary whitespace-nowrap">
                          {c.owner.firstName} {c.owner.lastName}
                        </td>
                      )}
                      {visibleCols.has('value') && (
                        <td className="px-3.5 py-2.5 font-medium text-primary whitespace-nowrap tabular-nums">
                          {formatCurrency(c.contractValue, c.currency)}
                        </td>
                      )}
                      {visibleCols.has('effectiveDate') && (
                        <td className="px-3.5 py-2.5 text-xs text-secondary whitespace-nowrap tabular-nums">
                          {formatDate(c.effectiveDate)}
                        </td>
                      )}
                      {visibleCols.has('expirationDate') && (
                        <td className="px-3.5 py-2.5 text-xs text-secondary whitespace-nowrap tabular-nums">
                          {formatDate(c.expirationDate)}
                        </td>
                      )}
                      {visibleCols.has('priority') && (
                        <td className="px-3.5 py-2.5">
                          <Badge className={PRIORITY_STYLE[c.priority]}>{c.priority}</Badge>
                        </td>
                      )}
                      {visibleCols.has('confidentiality') && (
                        <td className="px-3.5 py-2.5">
                          <Badge className={CONFIDENTIALITY_STYLE[c.confidentiality]}>
                            {c.confidentiality}
                          </Badge>
                        </td>
                      )}
                      {visibleCols.has('status') && (
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <Badge
                            className={STATUS_STYLE[c.status].badgeClass}
                            dotClass={STATUS_STYLE[c.status].dotColor}
                          >
                            {STATUS_STYLE[c.status].label}
                          </Badge>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </Card>
        </LoadingOverlay>
      )}

      <ContractFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadContracts()}
      />

      <ConfirmDialog
        open={bulkArchiveConfirm}
        onClose={() => setBulkArchiveConfirm(false)}
        onConfirm={handleBulkArchive}
        title="Archive Selected Contracts"
        description={`Move ${archivableSelection.length} selected contract(s) to Archived status? Audit history and documents remain preserved.`}
        confirmLabel={`Archive (${archivableSelection.length})`}
        variant="primary"
        loading={bulkWorking}
      />
    </div>
  );
}
