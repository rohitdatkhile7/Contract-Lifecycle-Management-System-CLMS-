import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  CheckCircle2,
  Archive,
  Copy,
  GitCompare,
  Edit3,
  Scale,
} from 'lucide-react';
import { clausesApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { ClauseCategory, ClauseItem, ClauseRiskLevel, ClauseStatus } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
} from '../../components/ui/UiPrimitives';
import { ClauseLibrarySkeleton } from '../../components/skeletons';
import { LoadingOverlay } from '../../components/loaders';
import { FadeIn } from '../../components/motion';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

const RISK_STYLE: Record<ClauseRiskLevel, string> = {
  LOW: 'bg-success-soft text-success border-success/25',
  MEDIUM: 'bg-warning-soft text-warning border-warning/25',
  HIGH: 'bg-warning-soft text-warning border-warning/35',
  CRITICAL: 'bg-danger-soft text-danger border-danger/25',
};

export function ClauseLibraryPage() {
  const dispatch = useAppDispatch();
  const [categories, setCategories] = useState<ClauseCategory[]>([]);
  const [clauses, setClauses] = useState<ClauseItem[]>([]);
  const { initialLoading, isRefreshing, runLoad } = usePageLoading(true);

  const [selectedCat, setSelectedCat] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClauseStatus | ''>('');

  const [selectedClause, setSelectedClause] = useState<ClauseItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClause, setEditingClause] = useState<ClauseItem | null>(null);
  const [compareData, setCompareData] = useState<any>(null);

  const [form, setForm] = useState({
    categoryId: '',
    parentClauseId: '',
    code: '',
    title: '',
    description: '',
    clauseType: 'STANDARD',
    jurisdiction: 'Delaware, USA',
    riskLevel: 'LOW' as ClauseRiskLevel,
    contentText: '',
  });

  const loadCategories = async () => {
    const cats = await clausesApi.listCategories();
    setCategories(cats);
    return cats;
  };

  const loadClauses = useCallback(async () => {
    await runLoad(async () => {
      const data = await clausesApi.list({
        ...(selectedCat ? { categoryId: selectedCat } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setClauses(data);
      setSelectedClause((prev) => {
        if (!prev) return data[0] || null;
        return data.find((c) => c.id === prev.id) || data[0] || null;
      });
    });
  }, [selectedCat, q, statusFilter, runLoad]);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadClauses();
  }, [loadClauses]);

  const openCreate = (parentId = '') => {
    setEditingClause(null);
    setForm({
      categoryId: selectedCat || categories[0]?.id || '',
      parentClauseId: parentId,
      code: '',
      title: '',
      description: '',
      clauseType: parentId ? 'VARIANT' : 'STANDARD',
      jurisdiction: 'Delaware, USA',
      riskLevel: 'LOW',
      contentText: '',
    });
    setModalOpen(true);
  };

  const openEditDraft = async (cl: ClauseItem) => {
    let target = cl;
    const latest = cl.versions[0];
    if (latest && latest.status !== 'DRAFT') {
      await clausesApi.createNewVersion(cl.id, latest.id);
      target = await clausesApi.getById(cl.id);
    }
    setEditingClause(target);
    setForm({
      categoryId: target.category.id,
      parentClauseId: target.parentClauseId || '',
      code: target.code,
      title: target.title,
      description: target.description || '',
      clauseType: target.clauseType,
      jurisdiction: target.jurisdiction || '',
      riskLevel: target.riskLevel,
      contentText: target.versions[0]?.contentText || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingClause) {
        const draftVer =
          editingClause.versions.find((v) => v.status === 'DRAFT') || editingClause.versions[0];
        await clausesApi.updateDraft(editingClause.id, draftVer.id, {
          title: form.title,
          description: form.description || null,
          categoryId: form.categoryId,
          clauseType: form.clauseType,
          jurisdiction: form.jurisdiction || null,
          riskLevel: form.riskLevel,
          contentText: form.contentText,
        });
        dispatch(pushToast({ type: 'success', title: 'Clause draft updated' }));
      } else {
        await clausesApi.create({
          ...form,
          code: form.code.toUpperCase(),
          parentClauseId: form.parentClauseId || null,
        });
        dispatch(pushToast({ type: 'success', title: 'Clause created' }));
      }
      setModalOpen(false);
      loadClauses();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handlePublish = async (cl: ClauseItem) => {
    const latest = cl.versions[0];
    if (!latest) return;
    try {
      await clausesApi.publish(cl.id, latest.id);
      dispatch(
        pushToast({ type: 'success', title: `${cl.title} v${latest.versionNumber} published` })
      );
      loadClauses();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleRetire = async (cl: ClauseItem) => {
    await clausesApi.retire(cl.id);
    dispatch(pushToast({ type: 'info', title: `${cl.title} retired` }));
    loadClauses();
  };

  const handleDuplicate = async (cl: ClauseItem) => {
    await clausesApi.duplicate(cl.id);
    dispatch(pushToast({ type: 'success', title: 'Clause duplicated' }));
    loadClauses();
  };

  const handleCompare = async (cl: ClauseItem) => {
    if (cl.versions.length < 2) return;
    const res = await clausesApi.compare(cl.id, cl.versions[1].id, cl.versions[0].id);
    setCompareData(res);
  };

  const activeLatest = selectedClause?.versions[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clause Library"
        subtitle="Centralized legal clauses, approved fallback variants, version diffs, and risk classifications."
        actions={
          <PermissionGate permission="clauses:manage">
            <Button onClick={() => openCreate()}>
              <Plus className="h-4 w-4" /> New Clause
            </Button>
          </PermissionGate>
        }
      />

      {initialLoading ? (
        <ClauseLibrarySkeleton />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Category Navigation */}
        <Card className="lg:col-span-3 p-3 h-fit space-y-1">
          <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
            Categories
          </div>
          <button
            onClick={() => setSelectedCat('')}
            className={`w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedCat === ''
                ? 'bg-accent-soft text-accent'
                : 'text-secondary hover:bg-hover hover:text-primary'
            }`}
          >
            All Categories ({clauses.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCat(cat.id)}
              className={`w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium flex justify-between cursor-pointer transition-colors ${
                selectedCat === cat.id
                  ? 'bg-accent-soft text-accent'
                  : 'text-secondary hover:bg-hover hover:text-primary'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="text-muted tabular-nums">{cat._count?.clauses ?? 0}</span>
            </button>
          ))}
        </Card>

        {/* Center: Clause List */}
        <div className="lg:col-span-5 space-y-3">
          <Card className="p-3 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[170px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, code, text..."
                className="w-full rounded-lg border py-1.5 pl-8 pr-2.5 text-xs sm:text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ClauseStatus | '')}
              className="rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="RETIRED">Retired</option>
            </select>
          </Card>

          {clauses.length === 0 ? (
            <Card className="p-10 text-center text-xs sm:text-sm text-secondary">
              <BookOpen className="h-7 w-7 mx-auto text-muted mb-2" />
              No clauses found for this filter.
            </Card>
          ) : (
            <LoadingOverlay loading={isRefreshing}>
              <div className="space-y-2.5">
              {clauses.map((cl) => {
                const latest = cl.versions[0];
                const isSelected = selectedClause?.id === cl.id;
                return (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => setSelectedClause(cl)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-accent/60 bg-accent-soft/20'
                        : 'border-subtle bg-surface hover:border-strong hover:bg-elevated/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] rounded bg-elevated px-1.5 py-0.5 text-secondary">
                        {cl.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge className={RISK_STYLE[cl.riskLevel]}>{cl.riskLevel}</Badge>
                        <Badge
                          className={
                            cl.status === 'PUBLISHED'
                              ? 'bg-success-soft text-success border-success/25'
                              : cl.status === 'RETIRED'
                                ? 'bg-elevated text-muted'
                                : 'bg-warning-soft text-warning border-warning/25'
                          }
                        >
                          {cl.status} {latest ? `v${latest.versionNumber}` : ''}
                        </Badge>
                      </div>
                    </div>
                    <h3 className="mt-2 text-sm font-medium text-primary">{cl.title}</h3>
                    {latest && (
                      <p className="mt-1 text-xs text-secondary line-clamp-2">
                        {latest.contentText}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                      <span>{cl.category.name}</span>
                      <span>{cl.jurisdiction || 'Global'}</span>
                    </div>
                  </button>
                );
              })}
              </div>
            </LoadingOverlay>
          )}
        </div>

        {/* Right: Clause Inspector */}
        <div className="lg:col-span-4">
          {!selectedClause ? (
            <Card className="p-8 text-center text-xs text-secondary">
              <Scale className="mx-auto h-6 w-6 text-muted mb-2" />
              Select a clause from the list to inspect content, variants, and version history.
            </Card>
          ) : (
            <FadeIn key={selectedClause.id}>
            <Card className="p-5 space-y-4 sticky top-20">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-accent">{selectedClause.code}</div>
                  <h2 className="text-base font-semibold text-primary mt-0.5">
                    {selectedClause.title}
                  </h2>
                  {selectedClause.description && (
                    <p className="text-xs text-secondary mt-1">{selectedClause.description}</p>
                  )}
                </div>
                <Badge className={RISK_STYLE[selectedClause.riskLevel]}>
                  {selectedClause.riskLevel} RISK
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <PermissionGate permission="clauses:manage">
                  <Button size="sm" variant="outline" onClick={() => openEditDraft(selectedClause)}>
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDuplicate(selectedClause)}
                    title="Duplicate"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openCreate(selectedClause.id)}
                  >
                    + Variant
                  </Button>
                </PermissionGate>
                {activeLatest && activeLatest.status === 'DRAFT' && (
                  <PermissionGate permission="clauses:publish">
                    <Button size="sm" onClick={() => handlePublish(selectedClause)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Publish
                    </Button>
                  </PermissionGate>
                )}
                {selectedClause.status === 'PUBLISHED' && (
                  <PermissionGate permission="clauses:publish">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRetire(selectedClause)}
                      title="Retire"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  </PermissionGate>
                )}
                {selectedClause.versions.length >= 2 && (
                  <Button size="sm" variant="outline" onClick={() => handleCompare(selectedClause)}>
                    <GitCompare className="h-3.5 w-3.5" /> Diff
                  </Button>
                )}
              </div>

              {activeLatest && (
                <div className="rounded-xl border border-subtle bg-elevated/60 p-3.5 text-xs text-primary leading-relaxed whitespace-pre-wrap">
                  {activeLatest.contentText}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs border-t border-subtle pt-3">
                <div>
                  <div className="text-muted">Jurisdiction</div>
                  <div className="font-medium text-primary">
                    {selectedClause.jurisdiction || 'Global'}
                  </div>
                </div>
                <div>
                  <div className="text-muted">Clause Type</div>
                  <div className="font-medium text-primary">{selectedClause.clauseType}</div>
                </div>
              </div>

              {selectedClause.variants && selectedClause.variants.length > 0 && (
                <div className="border-t border-subtle pt-3 space-y-1.5">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
                    Alternative Variants ({selectedClause.variants.length})
                  </div>
                  {selectedClause.variants.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/40 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium text-primary">{v.title}</span>
                      <Badge>{v.status}</Badge>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-subtle pt-3 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
                  Version History ({selectedClause.versions.length})
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {selectedClause.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between text-[11px] text-secondary tabular-nums"
                    >
                      <span>
                        v{ver.versionNumber} ({ver.status})
                      </span>
                      <span className="text-muted">{formatDateTime(ver.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
            </FadeIn>
          )}
        </div>
      </div>
      )}

      {/* Create/Edit Clause Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClause ? `Edit Clause (${editingClause.code})` : 'Create Library Clause'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-secondary mb-1.5">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">Code *</label>
              <input
                required
                disabled={Boolean(editingClause)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="PAY_NET_45"
                className="w-full rounded-lg border px-3 py-2 text-sm font-mono disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">Category *</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">Risk Level</label>
              <select
                value={form.riskLevel}
                onChange={(e) => setForm({ ...form, riskLevel: e.target.value as ClauseRiskLevel })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Jurisdiction
              </label>
              <input
                value={form.jurisdiction}
                onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Clause Legal Content * (Supports {'{{variables}}'})
            </label>
            <textarea
              required
              rows={5}
              value={form.contentText}
              onChange={(e) => setForm({ ...form, contentText: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Draft Clause</Button>
          </div>
        </form>
      </Modal>

      {/* Version Compare Modal */}
      <Modal
        open={Boolean(compareData)}
        onClose={() => setCompareData(null)}
        title="Clause Version Comparison"
        maxWidth="max-w-3xl"
      >
        {compareData && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-3">
              <div className="font-medium text-primary mb-2">
                Version {compareData.v1.versionNumber}
              </div>
              <p className="whitespace-pre-wrap text-secondary">{compareData.v1.contentText}</p>
            </div>
            <div className="rounded-lg border border-success/30 bg-success-soft/40 p-3">
              <div className="font-medium text-primary mb-2">
                Version {compareData.v2.versionNumber}
              </div>
              <p className="whitespace-pre-wrap text-secondary">{compareData.v2.contentText}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
