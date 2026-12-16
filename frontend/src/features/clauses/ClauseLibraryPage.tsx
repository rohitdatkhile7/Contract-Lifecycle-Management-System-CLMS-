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
} from 'lucide-react';
import { clausesApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { ClauseCategory, ClauseItem, ClauseRiskLevel, ClauseStatus } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { Badge, Button, Card, LoadingSkeleton, Modal } from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

const RISK_STYLE: Record<ClauseRiskLevel, string> = {
  LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function ClauseLibraryPage() {
  const dispatch = useAppDispatch();
  const [categories, setCategories] = useState<ClauseCategory[]>([]);
  const [clauses, setClauses] = useState<ClauseItem[]>([]);
  const [loading, setLoading] = useState(true);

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
    setLoading(true);
    try {
      const data = await clausesApi.list({
        ...(selectedCat ? { categoryId: selectedCat } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setClauses(data);
    } finally {
      setLoading(false);
    }
  }, [selectedCat, q, statusFilter]);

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
        const draftVer = editingClause.versions.find((v) => v.status === 'DRAFT') || editingClause.versions[0];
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
      dispatch(pushToast({ type: 'success', title: `${cl.title} v${latest.versionNumber} published` }));
      loadClauses();
      if (selectedClause?.id === cl.id) {
        setSelectedClause(await clausesApi.getById(cl.id));
      }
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Centralized Clause Library
          </h1>
          <p className="text-sm text-slate-500">
            Standardized legal clauses, approved variants, version history, and risk classifications.
          </p>
        </div>
        <PermissionGate permission="clauses:manage">
          <Button onClick={() => openCreate()}>
            <Plus className="h-4 w-4" /> New Clause
          </Button>
        </PermissionGate>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Nav */}
        <Card className="lg:col-span-3 p-3 h-fit space-y-1">
          <button
            onClick={() => setSelectedCat('')}
            className={`w-full text-left rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
              selectedCat === '' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Categories ({clauses.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCat(cat.id)}
              className={`w-full text-left rounded-lg px-3 py-2 text-xs font-medium flex justify-between cursor-pointer ${
                selectedCat === cat.id
                  ? 'bg-indigo-50 text-indigo-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-slate-400">{cat._count?.clauses ?? 0}</span>
            </button>
          ))}
        </Card>

        {/* Clause List */}
        <div className="lg:col-span-9 space-y-4">
          <Card className="p-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search clauses by title, code, or text..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ClauseStatus | '')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="RETIRED">Retired</option>
            </select>
          </Card>

          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : clauses.length === 0 ? (
            <Card className="p-10 text-center text-sm text-slate-500">
              <BookOpen className="h-8 w-8 mx-auto text-slate-300 mb-2" />
              No clauses found for this filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {clauses.map((cl) => {
                const latest = cl.versions[0];
                return (
                  <Card key={cl.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded font-semibold text-slate-700">
                            {cl.code}
                          </span>
                          <Badge className={RISK_STYLE[cl.riskLevel]}>{cl.riskLevel} RISK</Badge>
                          <Badge
                            className={
                              cl.status === 'PUBLISHED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : cl.status === 'RETIRED'
                                  ? 'bg-zinc-100 text-zinc-600'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                            }
                          >
                            {cl.status} {latest ? `· v${latest.versionNumber}` : ''}
                          </Badge>
                          <Badge>{cl.category.name}</Badge>
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-slate-900">{cl.title}</h3>
                        {cl.description && (
                          <p className="text-xs text-slate-500 mt-0.5">{cl.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <PermissionGate permission="clauses:manage">
                          <Button size="sm" variant="outline" onClick={() => openEditDraft(cl)}>
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDuplicate(cl)} title="Duplicate">
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openCreate(cl.id)}
                            title="Create Variant"
                          >
                            + Variant
                          </Button>
                        </PermissionGate>
                        {latest && latest.status === 'DRAFT' && (
                          <PermissionGate permission="clauses:publish">
                            <Button size="sm" onClick={() => handlePublish(cl)}>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Publish
                            </Button>
                          </PermissionGate>
                        )}
                        {cl.status === 'PUBLISHED' && (
                          <PermissionGate permission="clauses:publish">
                            <Button size="sm" variant="ghost" onClick={() => handleRetire(cl)} title="Retire">
                              <Archive className="h-3.5 w-3.5 text-slate-500" />
                            </Button>
                          </PermissionGate>
                        )}
                        {cl.versions.length >= 2 && (
                          <Button size="sm" variant="ghost" onClick={() => handleCompare(cl)}>
                            <GitCompare className="h-3.5 w-3.5" /> Diff
                          </Button>
                        )}
                      </div>
                    </div>

                    {latest && (
                      <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3 text-xs text-slate-700 font-serif leading-relaxed">
                        {latest.contentText}
                      </div>
                    )}

                    <div className="flex flex-wrap justify-between text-[11px] text-slate-400">
                      <span>
                        Jurisdiction: {cl.jurisdiction || 'Global'} · Type: {cl.clauseType}
                        {cl.variants && cl.variants.length > 0
                          ? ` · ${cl.variants.length} variant(s)`
                          : ''}
                      </span>
                      <span>Updated {formatDateTime(latest?.createdAt)}</span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
              <input
                required
                disabled={Boolean(editingClause)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="PAY_NET_45"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Risk Level</label>
              <select
                value={form.riskLevel}
                onChange={(e) => setForm({ ...form, riskLevel: e.target.value as ClauseRiskLevel })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jurisdiction
              </label>
              <input
                value={form.jurisdiction}
                onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Clause Legal Content * (Supports {'{{variables}}'})
            </label>
            <textarea
              required
              rows={5}
              value={form.contentText}
              onChange={(e) => setForm({ ...form, contentText: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 bg-rose-50/30">
              <div className="font-semibold text-slate-700 mb-2">
                Version {compareData.v1.versionNumber}
              </div>
              <p className="whitespace-pre-wrap text-slate-700">{compareData.v1.contentText}</p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 bg-emerald-50/30">
              <div className="font-semibold text-slate-700 mb-2">
                Version {compareData.v2.versionNumber}
              </div>
              <p className="whitespace-pre-wrap text-slate-700">{compareData.v2.contentText}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
