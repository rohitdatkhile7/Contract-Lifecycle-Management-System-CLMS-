import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Editor } from '@tiptap/react';
import {
  ArrowLeft,
  Save,
  FileDown,
  BookOpen,
  History,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Trash2,
  GitCompare,
  RotateCcw,
  RefreshCw,
  FileEdit,
  Eye,
  ListTree,
} from 'lucide-react';
import { contractsApi } from '../../api/domain.api';
import { clausesApi, draftingApi, templatesApi, workflowsApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  ClauseItem,
  Contract,
  ContractDraftWorkspace,
  DocumentTemplate,
  SmartVariable,
  WorkflowInstance,
} from '../../types';
import { STATUS_STYLE, formatCurrency, formatDate, formatDateTime, formatFileSize } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
} from '../../components/ui/UiPrimitives';
import { DraftingSkeleton, TemplateLibrarySkeleton } from '../../components/skeletons';
import { LoadingOverlay, ProgressLoader } from '../../components/loaders';
import { AnimatedTabs } from '../../components/motion';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { RichTextEditor } from '../../components/editor/RichTextEditor';

export function DraftingIndexPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const { initialLoading, isRefreshing, runLoad } = usePageLoading(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    runLoad(async () => {
      const res = await contractsApi.list({ limit: 30, ...(q.trim() ? { q: q.trim() } : {}) });
      setContracts(res.data);
    });
  }, [q, runLoad]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Drafting Workspace"
        subtitle="Select a contract record to launch the 3-pane authoring studio, insert approved clauses, and export DOCX/PDF."
        actions={
          <Link
            to="/requests?new=1"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-accent-hover"
          >
            Start Contract Request
          </Link>
        }
      />

      <Card className="p-3.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter contracts by title, reference #, or counterparty..."
          className="w-full max-w-md rounded-lg border px-3 py-1.5 text-sm"
        />
      </Card>

      {initialLoading ? (
        <TemplateLibrarySkeleton cards={6} />
      ) : contracts.length === 0 ? (
        <EmptyState
          icon={<FileEdit className="h-5 w-5" />}
          title="No contracts available for drafting"
          description="Create a contract in the repository or submit a contract request to start drafting."
        />
      ) : (
        <LoadingOverlay loading={isRefreshing}>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {contracts.map((c) => (
            <Card key={c.id} hover className="p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {c.contractNumber}
                  </span>
                  <Badge
                    className={STATUS_STYLE[c.status].badgeClass}
                    dotClass={STATUS_STYLE[c.status].dotColor}
                  >
                    {STATUS_STYLE[c.status].label}
                  </Badge>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-primary line-clamp-1">{c.title}</h3>
                <p className="mt-0.5 text-xs text-secondary">
                  {c.counterparty.name} · {c.contractType.name}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-subtle pt-3 text-xs">
                <span className="text-muted tabular-nums">
                  {formatCurrency(c.contractValue, c.currency)}
                </span>
                <Link
                  to={`/contracts/${c.id}/draft`}
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  <FileEdit className="h-3.5 w-3.5" /> Open Studio
                </Link>
              </div>
            </Card>
          ))}
        </div>
        </LoadingOverlay>
      )}
    </div>
  );
}

export function DraftingWorkspacePage() {
  const { id: contractId } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const [workspace, setWorkspace] = useState<ContractDraftWorkspace | null>(null);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [clauses, setClauses] = useState<ClauseItem[]>([]);
  const [variables, setVariables] = useState<SmartVariable[]>([]);
  const [wfInstances, setWfInstances] = useState<WorkflowInstance[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTemplateVerId, setSelectedTemplateVerId] = useState('');
  const [contentJson, setContentJson] = useState<any>(null);
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [changeSummary, setChangeSummary] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [rightTab, setRightTab] = useState<'clauses' | 'variables' | 'versions' | 'export'>('clauses');
  const [clauseSearch, setClauseSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saveToRepo, setSaveToRepo] = useState(true);
  const [compareData, setCompareData] = useState<any>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadAll = useCallback(async () => {
    if (!contractId) return;
    setLoading(true);
    try {
      const [ws, tpls, cls, vars, wfs] = await Promise.all([
        draftingApi.getWorkspace(contractId),
        templatesApi.list({ publishedOnly: true }),
        clausesApi.list({ status: 'PUBLISHED' }),
        templatesApi.variableCatalog(),
        workflowsApi.listInstances({ contractId }),
      ]);
      setWorkspace(ws);
      setTemplates(tpls);
      setClauses(cls);
      setVariables(vars);
      setWfInstances(wfs);

      const latest = ws.draft?.versions[0];
      if (latest) {
        setContentJson(latest.contentJson);
        setHeaderText(latest.headerText || '');
        setFooterText(latest.footerText || '');
        setHasUnsavedChanges(false);
      }

      const defaultPubTpl = tpls.find(
        (t) => t.id === ws.contract.contractType.id || t.currentVersionId
      );
      if (!selectedTemplateVerId && defaultPubTpl?.currentVersionId) {
        setSelectedTemplateVerId(defaultPubTpl.currentVersionId);
      }
    } finally {
      setLoading(false);
    }
  }, [contractId, selectedTemplateVerId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const outlineHeadings = useMemo(() => {
    const blocks = contentJson?.content;
    if (!Array.isArray(blocks)) return [];
    return blocks
      .filter((b: any) => b.type === 'heading')
      .map((b: any, i: number) => ({
        id: `h-${i}`,
        level: b.attrs?.level || 1,
        text: (b.content || []).map((c: any) => c.text || '').join('') || `Section ${i + 1}`,
      }));
  }, [contentJson]);

  const handleInitialize = async () => {
    if (!contractId) return;
    try {
      const ws = await draftingApi.initialize(contractId, {
        ...(selectedTemplateVerId ? { templateVersionId: selectedTemplateVerId } : {}),
      });
      setWorkspace(ws);
      const latest = ws.draft?.versions[0];
      if (latest) {
        setContentJson(latest.contentJson);
        setHeaderText(latest.headerText || '');
        setFooterText(latest.footerText || '');
        setHasUnsavedChanges(false);
      }
      dispatch(pushToast({ type: 'success', title: 'Draft initialized from template' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleSaveVersion = async () => {
    if (!workspace?.draft) return;
    setSaving(true);
    try {
      const ws = await draftingApi.saveDraft(workspace.draft.id, {
        contentJson,
        headerText: headerText || null,
        footerText: footerText || null,
        changeSummary: changeSummary.trim() || undefined,
        createNewVersion: true,
      });
      setWorkspace(ws);
      setChangeSummary('');
      setHasUnsavedChanges(false);
      dispatch(pushToast({ type: 'success', title: 'New draft version saved' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleInsertVariable = (key: string) => {
    if (!editor || !workspace) return;
    const resolved = workspace.defaultVariables[key] || `{{${key}}}`;
    editor.chain().focus().insertContent(resolved).run();
    setHasUnsavedChanges(true);
  };

  const handleInsertClause = async (clauseId: string) => {
    if (!workspace?.draft) return;
    try {
      await draftingApi.insertClause(workspace.draft.id, { clauseId });
      dispatch(pushToast({ type: 'success', title: 'Clause snapshot inserted' }));
      loadAll();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleReplaceClause = async (clauseId: string) => {
    if (!workspace?.draft || !replaceTargetId) return;
    try {
      await draftingApi.replaceClause(workspace.draft.id, replaceTargetId, { clauseId });
      setReplaceTargetId(null);
      dispatch(pushToast({ type: 'success', title: 'Clause replaced with selected variant' }));
      loadAll();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleRemoveClause = async (instanceId: string) => {
    if (!workspace?.draft) return;
    await draftingApi.removeClause(workspace.draft.id, instanceId);
    loadAll();
  };

  const handleMoveClause = async (idx: number, dir: -1 | 1) => {
    if (!workspace?.draft) return;
    const list = [...workspace.clauseInstances];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    await draftingApi.reorderClauses(
      workspace.draft.id,
      list.map((c) => c.id)
    );
    loadAll();
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!workspace?.draft) return;
    const ws = await draftingApi.restoreVersion(workspace.draft.id, versionId);
    setWorkspace(ws);
    const latest = ws.draft?.versions[0];
    if (latest) setContentJson(latest.contentJson);
    setHasUnsavedChanges(false);
    dispatch(pushToast({ type: 'success', title: 'Restored as new draft version' }));
  };

  const handleCompareVersions = async () => {
    if (!workspace?.draft || workspace.draft.versions.length < 2) return;
    const vNew = workspace.draft.versions[0];
    const vOld = workspace.draft.versions[1];
    const res = await draftingApi.compare(workspace.draft.id, vOld.id, vNew.id);
    setCompareData(res);
  };

  const handleGenerate = async (format: 'DOCX' | 'PDF') => {
    if (!workspace?.draft) return;
    setGenerating(true);
    try {
      await draftingApi.generate(workspace.draft.id, {
        format,
        saveToRepository: saveToRepo,
      });
      dispatch(
        pushToast({
          type: 'success',
          title: `${format} document generated`,
          description: saveToRepo ? 'Saved directly into Contract Repository.' : undefined,
        })
      );
      loadAll();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadRecord = async (recordId: string, fileName: string) => {
    const blob = await draftingApi.downloadRecordBlob(recordId);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !workspace) return <DraftingSkeleton />;

  const { contract, draft, clauseInstances, defaultVariables } = workspace;
  const activeWf = wfInstances[0];
  const latestDraftVer = draft?.versions[0];
  const filteredClauses = clauses.filter(
    (c) =>
      !clauseSearch.trim() ||
      c.title.toLowerCase().includes(clauseSearch.toLowerCase()) ||
      c.code.toLowerCase().includes(clauseSearch.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Top Authoring Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 rounded-xl border border-subtle bg-surface p-3.5">
        <div>
          <Link
            to={`/contracts/${contract.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {contract.contractNumber}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-semibold text-primary">{contract.title}</h1>
            <Badge className={STATUS_STYLE[contract.status].badgeClass}>
              {STATUS_STYLE[contract.status].label}
            </Badge>
            {latestDraftVer && (
              <Badge className="bg-elevated text-primary border-strong">
                v{latestDraftVer.versionNumber}
              </Badge>
            )}
            {activeWf && (
              <Badge className="bg-accent-soft text-accent border-accent/25">
                Workflow: {activeWf.workflowVersion.workflow.name} ({activeWf.status})
              </Badge>
            )}
            {draft && (
              <span
                className={`text-[11px] font-medium ${
                  hasUnsavedChanges ? 'text-warning' : 'text-success'
                }`}
              >
                {hasUnsavedChanges ? 'Unsaved changes' : 'Synced'}
              </span>
            )}
          </div>
        </div>

        {draft && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Version note..."
              className="rounded-lg border px-2.5 py-1.5 text-xs w-40"
            />
            <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-3.5 w-3.5" /> Preview
            </Button>
            <PermissionGate permission="drafts:edit">
              <Button size="sm" loading={saving} onClick={handleSaveVersion}>
                <Save className="h-3.5 w-3.5" /> Save Version
              </Button>
            </PermissionGate>
            <PermissionGate permission="drafts:generate">
              <Button
                size="sm"
                variant="outline"
                loading={generating}
                onClick={() => handleGenerate('DOCX')}
              >
                <FileDown className="h-3.5 w-3.5" /> DOCX
              </Button>
              <Button
                size="sm"
                variant="outline"
                loading={generating}
                onClick={() => handleGenerate('PDF')}
              >
                <FileDown className="h-3.5 w-3.5" /> PDF
              </Button>
            </PermissionGate>
          </div>
        )}
      </div>

      {/* Initialize Draft State */}
      {!draft ? (
        <Card className="p-8 max-w-2xl mx-auto space-y-4 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-primary">Initialize Contract Draft</h2>
          <p className="text-xs sm:text-sm text-secondary">
            Select a published legal template to populate contract variables and default clauses, or
            start with a blank structured agreement.
          </p>
          <div className="max-w-md mx-auto space-y-3">
            <select
              value={selectedTemplateVerId}
              onChange={(e) => setSelectedTemplateVerId(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="">Blank Contract Draft (No Template)</option>
              {templates
                .filter((t) => t.currentVersionId)
                .map((t) => (
                  <option key={t.id} value={t.currentVersionId!}>
                    {t.name} ({t.code})
                  </option>
                ))}
            </select>
            <PermissionGate permission="drafts:edit">
              <Button className="w-full" onClick={handleInitialize}>
                Initialize Drafting Workspace
              </Button>
            </PermissionGate>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT PANEL: Structure, Clause Navigation & Metadata Summary */}
          <div className="lg:col-span-3 xl:col-span-2 space-y-3">
            <Card className="p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                <ListTree className="h-3.5 w-3.5" /> Structure
              </div>
              {outlineHeadings.length === 0 ? (
                <p className="text-[11px] text-secondary">Add H1/H2 headings to build an outline.</p>
              ) : (
                <div className="space-y-1">
                  {outlineHeadings.map((h) => (
                    <div
                      key={h.id}
                      style={{ paddingLeft: `${(h.level - 1) * 10}px` }}
                      className="text-xs text-secondary truncate hover:text-primary"
                    >
                      {h.text}
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-subtle pt-2.5 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
                  Clauses ({clauseInstances.length})
                </div>
                {clauseInstances.length === 0 ? (
                  <p className="text-[11px] text-muted">No clauses</p>
                ) : (
                  <div className="space-y-1">
                    {clauseInstances.map((ci, idx) => (
                      <div key={ci.id} className="text-[11px] text-secondary truncate">
                        {idx + 1}. {ci.titleSnapshot}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-3.5 space-y-2 text-[11px]">
              <div className="font-medium uppercase tracking-wider text-muted">Metadata</div>
              <div>
                <span className="text-muted">Party:</span>{' '}
                <span className="text-primary">{contract.counterparty.name}</span>
              </div>
              <div>
                <span className="text-muted">Value:</span>{' '}
                <span className="text-primary tabular-nums">
                  {formatCurrency(contract.contractValue, contract.currency)}
                </span>
              </div>
              <div>
                <span className="text-muted">Effective:</span>{' '}
                <span className="text-primary tabular-nums">{formatDate(contract.effectiveDate)}</span>
              </div>
              <div>
                <span className="text-muted">Expires:</span>{' '}
                <span className="text-primary tabular-nums">
                  {formatDate(contract.expirationDate)}
                </span>
              </div>
            </Card>
          </div>

          {/* CENTER PANEL: Document Canvas */}
          <div className="lg:col-span-9 xl:col-span-6 space-y-3">
            <Card className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-muted mb-1">
                  Page Header
                </label>
                <input
                  value={headerText}
                  onChange={(e) => {
                    setHeaderText(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  className="w-full rounded-md border px-2.5 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted mb-1">
                  Page Footer
                </label>
                <input
                  value={footerText}
                  onChange={(e) => {
                    setFooterText(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  className="w-full rounded-md border px-2.5 py-1 text-xs"
                />
              </div>
            </Card>

            <RichTextEditor
              contentJson={contentJson}
              onChange={(next) => {
                setContentJson(next);
                setHasUnsavedChanges(true);
              }}
              onEditorReady={setEditor}
            />
          </div>

          {/* RIGHT PANEL: Clauses, Variables, Versions, Export */}
          <Card className="lg:col-span-12 xl:col-span-4 p-4 flex flex-col gap-4 h-fit">
            <AnimatedTabs
              variant="pill"
              fullWidth
              layoutId="drafting-inspector-tabs"
              activeTab={rightTab}
              onChange={setRightTab}
              tabs={[
                { key: 'clauses', label: 'Clauses' },
                { key: 'variables', label: 'Variables' },
                { key: 'versions', label: 'Versions' },
                { key: 'export', label: 'Export' },
              ]}
            />

            {rightTab === 'clauses' && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-medium text-primary mb-2">
                    Attached Clause Snapshots ({clauseInstances.length})
                  </div>
                  {clauseInstances.length === 0 ? (
                    <p className="text-xs text-muted">No clauses attached yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {clauseInstances.map((ci, idx) => (
                        <div
                          key={ci.id}
                          className="rounded-lg border border-subtle bg-elevated/50 p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-primary truncate">
                              {idx + 1}. {ci.titleSnapshot}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => handleMoveClause(idx, -1)}
                                className="p-0.5 text-muted hover:text-primary cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleMoveClause(idx, 1)}
                                className="p-0.5 text-muted hover:text-primary cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => setReplaceTargetId(ci.id)}
                                title="Replace Variant"
                                className="p-0.5 text-accent hover:text-accent-hover cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleRemoveClause(ci.id)}
                                className="p-0.5 text-danger hover:opacity-80 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <div className="text-[10px] font-mono text-muted">
                            {ci.clause.code} v{ci.clauseVersion.versionNumber} · Immutable Snapshot
                          </div>
                          <p className="text-[11px] text-secondary line-clamp-2">
                            {ci.renderedContent}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-subtle pt-3 space-y-2">
                  <div className="text-xs font-medium text-primary flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-accent" /> Insert Published Clause
                  </div>
                  <input
                    value={clauseSearch}
                    onChange={(e) => setClauseSearch(e.target.value)}
                    placeholder="Search clause library..."
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                  />
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {filteredClauses.map((cl) => (
                      <div
                        key={cl.id}
                        className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/40 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-medium text-primary truncate">{cl.title}</div>
                          <div className="font-mono text-[10px] text-muted">{cl.code}</div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => handleInsertClause(cl.id)}>
                          Insert
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'variables' && (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                <p className="text-[11px] text-secondary">
                  Click a variable to insert its resolved contract value at the cursor.
                </p>
                {variables.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => handleInsertVariable(v.key)}
                    className="w-full text-left rounded-lg border border-subtle bg-elevated/40 px-2.5 py-1.5 text-xs hover:border-accent/50 hover:bg-accent-soft/30 cursor-pointer transition-colors"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-primary">{v.label}</span>
                      <span className="font-mono text-[10px] text-accent">{v.key}</span>
                    </div>
                    <div className="text-[11px] text-muted truncate mt-0.5">
                      {defaultVariables[v.key] || '—'}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {rightTab === 'versions' && (
              <div className="space-y-3">
                {draft.versions.length >= 2 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={handleCompareVersions}
                  >
                    <GitCompare className="h-3.5 w-3.5" /> Compare Latest Two Versions
                  </Button>
                )}
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {draft.versions.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-subtle bg-elevated/40 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-primary flex items-center gap-1 tabular-nums">
                          <History className="h-3 w-3 text-accent" /> Version {v.versionNumber}
                        </span>
                        {draft.currentVersionId === v.id ? (
                          <Badge className="bg-success-soft text-success border-success/25">
                            Current
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRestoreVersion(v.id)}
                          >
                            <RotateCcw className="h-3 w-3" /> Restore
                          </Button>
                        )}
                      </div>
                      <div className="text-[11px] text-secondary">{v.changeSummary}</div>
                      <div className="text-[10px] text-muted tabular-nums">
                        {v.author.firstName} {v.author.lastName} · {formatDateTime(v.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {rightTab === 'export' && (
              <div className="space-y-4 text-xs">
                <label className="flex items-center gap-2 font-medium text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToRepo}
                    onChange={(e) => setSaveToRepo(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  Save generated document to Repository
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <Button loading={generating} onClick={() => handleGenerate('DOCX')}>
                    <FileDown className="h-3.5 w-3.5" /> Generate DOCX
                  </Button>
                  <Button
                    variant="outline"
                    loading={generating}
                    onClick={() => handleGenerate('PDF')}
                  >
                    <FileDown className="h-3.5 w-3.5" /> Generate PDF
                  </Button>
                </div>

                {generating && (
                  <ProgressLoader label="Rendering document & storing output..." />
                )}

                <div className="border-t border-subtle pt-3 space-y-2">
                  <div className="font-medium text-primary">Generated Outputs</div>
                  {draft.generationJobs.flatMap((j) => j.records).length === 0 ? (
                    <p className="text-muted">No documents generated yet.</p>
                  ) : (
                    draft.generationJobs
                      .flatMap((j) => j.records)
                      .map((rec) => (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/40 px-2.5 py-2"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-medium text-primary truncate">{rec.fileName}</div>
                            <div className="text-[10px] text-muted tabular-nums">
                              {rec.format} · {formatFileSize(rec.fileSize)}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadRecord(rec.id, rec.fileName)}
                          >
                            Download
                          </Button>
                        </div>
                      ))
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Replace Clause Modal */}
      <Modal
        open={Boolean(replaceTargetId)}
        onClose={() => setReplaceTargetId(null)}
        title="Replace Clause with Variant"
        maxWidth="max-w-lg"
      >
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {clauses.map((cl) => (
            <div
              key={cl.id}
              className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/40 p-3 text-xs"
            >
              <div>
                <div className="font-medium text-primary">{cl.title}</div>
                <div className="font-mono text-[10px] text-muted">{cl.code}</div>
              </div>
              <Button size="sm" onClick={() => handleReplaceClause(cl.id)}>
                Select
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      {/* Draft Compare Modal */}
      <Modal
        open={Boolean(compareData)}
        onClose={() => setCompareData(null)}
        title="Draft Version Comparison"
        maxWidth="max-w-3xl"
      >
        {compareData && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-3">
              <div className="font-medium text-primary mb-2">
                Version {compareData.v1.versionNumber}
              </div>
              <pre className="whitespace-pre-wrap font-sans text-secondary">
                {compareData.v1.plainText}
              </pre>
            </div>
            <div className="rounded-lg border border-success/30 bg-success-soft/40 p-3">
              <div className="font-medium text-primary mb-2">
                Version {compareData.v2.versionNumber}
              </div>
              <pre className="whitespace-pre-wrap font-sans text-secondary">
                {compareData.v2.plainText}
              </pre>
            </div>
          </div>
        )}
      </Modal>

      {/* Live Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`Draft Preview — ${contract.title}`}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-3">
          <div className="text-xs text-secondary border-b border-subtle pb-2">
            Header: <strong className="text-primary">{headerText || '—'}</strong> · Footer:{' '}
            <strong className="text-primary">{footerText || '—'}</strong>
          </div>
          <RichTextEditor contentJson={contentJson} readOnly />
        </div>
      </Modal>
    </div>
  );
}
