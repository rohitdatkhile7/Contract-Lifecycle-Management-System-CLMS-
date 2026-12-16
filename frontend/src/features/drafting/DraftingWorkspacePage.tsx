import { useCallback, useEffect, useState } from 'react';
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
} from 'lucide-react';
import { clausesApi, draftingApi, templatesApi, workflowsApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  ClauseItem,
  ContractDraftWorkspace,
  DocumentTemplate,
  SmartVariable,
  WorkflowInstance,
} from '../../types';
import { formatDateTime, formatFileSize } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { Badge, Button, Card, LoadingSkeleton, Modal } from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { RichTextEditor } from '../../components/editor/RichTextEditor';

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

  const [rightTab, setRightTab] = useState<'variables' | 'clauses' | 'versions' | 'export'>('clauses');
  const [clauseSearch, setClauseSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saveToRepo, setSaveToRepo] = useState(true);
  const [compareData, setCompareData] = useState<any>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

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
  }, [contractId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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

  if (loading || !workspace) return <LoadingSkeleton rows={7} />;

  const { contract, draft, clauseInstances, defaultVariables } = workspace;
  const activeWf = wfInstances[0];
  const filteredClauses = clauses.filter(
    (c) =>
      !clauseSearch.trim() ||
      c.title.toLowerCase().includes(clauseSearch.toLowerCase()) ||
      c.code.toLowerCase().includes(clauseSearch.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <Link
            to={`/contracts/${contract.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Contract {contract.contractNumber}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900">
              Drafting Workspace — {contract.title}
            </h1>
            <Badge>{contract.status}</Badge>
            {activeWf && (
              <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200">
                Workflow: {activeWf.workflowVersion.workflow.name} ({activeWf.status})
              </Badge>
            )}
          </div>
        </div>

        {draft && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Version change note..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-48"
            />
            <PermissionGate permission="drafts:edit">
              <Button loading={saving} onClick={handleSaveVersion}>
                <Save className="h-4 w-4" /> Save Version
              </Button>
            </PermissionGate>
            <PermissionGate permission="drafts:generate">
              <Button variant="outline" loading={generating} onClick={() => handleGenerate('DOCX')}>
                <FileDown className="h-4 w-4" /> DOCX
              </Button>
              <Button variant="outline" loading={generating} onClick={() => handleGenerate('PDF')}>
                <FileDown className="h-4 w-4" /> PDF
              </Button>
            </PermissionGate>
          </div>
        )}
      </div>

      {/* Initialize Draft State */}
      {!draft ? (
        <Card className="p-8 max-w-2xl mx-auto space-y-4 text-center">
          <Sparkles className="h-10 w-10 text-indigo-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Initialize Contract Draft</h2>
          <p className="text-sm text-slate-500">
            Select a published legal template to populate contract variables and default clauses, or start with a blank structured agreement.
          </p>
          <div className="max-w-md mx-auto space-y-3">
            <select
              value={selectedTemplateVerId}
              onChange={(e) => setSelectedTemplateVerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Document Editor */}
          <div className="lg:col-span-8 space-y-4">
            <Card className="p-3 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Page Header
                </label>
                <input
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Page Footer
                </label>
                <input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
            </Card>

            <RichTextEditor
              contentJson={contentJson}
              onChange={setContentJson}
              onEditorReady={setEditor}
            />
          </div>

          {/* Right Inspector Panel */}
          <Card className="lg:col-span-4 p-4 flex flex-col gap-4 h-fit">
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
              {(
                [
                  { key: 'clauses', label: 'Clauses' },
                  { key: 'variables', label: 'Variables' },
                  { key: 'versions', label: 'Versions' },
                  { key: 'export', label: 'Export' },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  onClick={() => setRightTab(t.key)}
                  className={`rounded-md py-1.5 cursor-pointer ${
                    rightTab === t.key ? 'bg-white text-indigo-700 shadow-2xs font-semibold' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {rightTab === 'clauses' && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Attached Clause Snapshots ({clauseInstances.length})
                  </div>
                  {clauseInstances.length === 0 ? (
                    <p className="text-xs text-slate-400">No clauses attached yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {clauseInstances.map((ci, idx) => (
                        <div
                          key={ci.id}
                          className="rounded-lg border border-slate-200 p-2.5 text-xs space-y-1 bg-slate-50/50"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">
                              {idx + 1}. {ci.titleSnapshot}
                            </span>
                            <div className="flex items-center gap-1">
                              <button onClick={() => handleMoveClause(idx, -1)} className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button onClick={() => handleMoveClause(idx, 1)} className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => setReplaceTargetId(ci.id)}
                                title="Replace Variant"
                                className="p-0.5 text-indigo-600 hover:text-indigo-800 cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleRemoveClause(ci.id)}
                                className="p-0.5 text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            Source: {ci.clause.code} v{ci.clauseVersion.versionNumber} (Immutable Snapshot)
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2">{ci.renderedContent}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-indigo-600" /> Insert Published Clause
                  </div>
                  <input
                    value={clauseSearch}
                    onChange={(e) => setClauseSearch(e.target.value)}
                    placeholder="Search clause library..."
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <div className="max-h-52 overflow-y-auto space-y-1.5">
                    {filteredClauses.map((cl) => (
                      <div
                        key={cl.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-semibold text-slate-800 truncate">{cl.title}</div>
                          <div className="font-mono text-[10px] text-slate-400">{cl.code}</div>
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
              <div className="space-y-2 max-h-96 overflow-y-auto">
                <p className="text-[11px] text-slate-500">
                  Click a variable to insert its live contract value at the cursor.
                </p>
                {variables.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => handleInsertVariable(v.key)}
                    className="w-full text-left rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:border-indigo-300 hover:bg-indigo-50/40 cursor-pointer"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-800">{v.label}</span>
                      <span className="font-mono text-[10px] text-indigo-600">{v.key}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {defaultVariables[v.key] || '—'}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {rightTab === 'versions' && (
              <div className="space-y-3">
                {draft.versions.length >= 2 && (
                  <Button size="sm" variant="outline" className="w-full" onClick={handleCompareVersions}>
                    <GitCompare className="h-3.5 w-3.5" /> Compare Latest Two Versions
                  </Button>
                )}
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {draft.versions.map((v) => (
                    <div key={v.id} className="rounded-lg border border-slate-200 p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 flex items-center gap-1">
                          <History className="h-3 w-3 text-indigo-600" /> Version {v.versionNumber}
                        </span>
                        {draft.currentVersionId === v.id ? (
                          <Badge className="bg-emerald-50 text-emerald-700">Current</Badge>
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
                      <div className="text-[11px] text-slate-600">{v.changeSummary}</div>
                      <div className="text-[10px] text-slate-400">
                        {v.author.firstName} {v.author.lastName} · {formatDateTime(v.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {rightTab === 'export' && (
              <div className="space-y-4 text-xs">
                <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToRepo}
                    onChange={(e) => setSaveToRepo(e.target.checked)}
                  />
                  Automatically save generated document to Repository
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <Button loading={generating} onClick={() => handleGenerate('DOCX')}>
                    <FileDown className="h-4 w-4" /> Generate DOCX
                  </Button>
                  <Button variant="outline" loading={generating} onClick={() => handleGenerate('PDF')}>
                    <FileDown className="h-4 w-4" /> Generate PDF
                  </Button>
                </div>

                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <div className="font-semibold text-slate-700">Generated Outputs</div>
                  {draft.generationJobs.flatMap((j) => j.records).length === 0 ? (
                    <p className="text-slate-400">No documents generated yet.</p>
                  ) : (
                    draft.generationJobs
                      .flatMap((j) => j.records)
                      .map((rec) => (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-2"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-semibold text-slate-800 truncate">{rec.fileName}</div>
                            <div className="text-[10px] text-slate-400">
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
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900">{cl.title}</div>
                <div className="font-mono text-[10px] text-slate-400">{cl.code}</div>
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
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 bg-rose-50/30">
              <div className="font-semibold mb-2">Version {compareData.v1.versionNumber}</div>
              <pre className="whitespace-pre-wrap font-sans text-slate-700">
                {compareData.v1.plainText}
              </pre>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 bg-emerald-50/30">
              <div className="font-semibold mb-2">Version {compareData.v2.versionNumber}</div>
              <pre className="whitespace-pre-wrap font-sans text-slate-700">
                {compareData.v2.plainText}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
