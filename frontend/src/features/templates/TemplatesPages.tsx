import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Editor } from '@tiptap/react';
import {
  FileCode2,
  Plus,
  Copy,
  Edit3,
  Eye,
  CheckCircle2,
  ArrowLeft,
  CopyPlus,
  Archive,
  Search,
  LayoutGrid,
  List as ListIcon,
} from 'lucide-react';
import { contractsApi } from '../../api/domain.api';
import { clausesApi, templatesApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  ClauseItem,
  ContractType,
  DocumentTemplate,
  SmartVariable,
  TemplateStatus,
} from '../../types';
import { formatDateTime } from '../../utils/formatters';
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
import { LoadingOverlay } from '../../components/loaders';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { RichTextEditor } from '../../components/editor/RichTextEditor';

const TPL_STATUS_STYLE: Record<TemplateStatus, string> = {
  DRAFT: 'bg-warning-soft text-warning border-warning/25',
  REVIEW_READY: 'bg-info-soft text-info border-info/25',
  PUBLISHED: 'bg-success-soft text-success border-success/25',
  ARCHIVED: 'bg-elevated text-muted border-subtle',
};

export function TemplatesListPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [types, setTypes] = useState<ContractType[]>([]);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { initialLoading, isRefreshing, error, runLoad } = usePageLoading(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', description: '', contractTypeId: '' });

  const loadData = useCallback(async () => {
    await runLoad(
      async () => {
        const [tpls, t] = await Promise.all([
          templatesApi.list({
            ...(q.trim() ? { q: q.trim() } : {}),
            ...(typeFilter ? { contractTypeId: typeFilter } : {}),
          }),
          contractsApi.listTypes(),
        ]);
        setTemplates(tpls);
        setTypes(t);
      },
      (err) => getApiErrorMessage(err, 'Failed to load document templates')
    );
  }, [q, typeFilter, runLoad]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await templatesApi.create({
        name: form.name,
        code: form.code.toUpperCase(),
        description: form.description || undefined,
        contractTypeId: form.contractTypeId || null,
        contentJson: {
          type: 'doc',
          content: [
            {
              type: 'heading',
              attrs: { level: 1, textAlign: 'center' },
              content: [{ type: 'text', text: form.name.toUpperCase() }],
            },
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'This agreement is entered into between {{organization.legal_name}} and {{counterparty.legal_name}} effective {{contract.effective_date}}.',
                },
              ],
            },
          ],
        },
      });
      dispatch(pushToast({ type: 'success', title: 'Template created' }));
      setCreateOpen(false);
      navigate(`/templates/${created.id}/builder`);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleDuplicate = async (id: string) => {
    await templatesApi.duplicate(id);
    dispatch(pushToast({ type: 'success', title: 'Template duplicated' }));
    loadData();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Templates"
        subtitle="Standardized legal agreement templates with immutable published versions and smart variables."
        actions={
          <PermissionGate permission="templates:manage">
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> New Template
            </Button>
          </PermissionGate>
        }
      />

      <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search templates by name or code..."
              className="w-full rounded-lg border py-1.5 pl-8.5 pr-3 text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            <option value="">All Contract Categories</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-subtle bg-elevated p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Card grid view"
            className={`rounded-md p-1.5 cursor-pointer transition-colors ${
              viewMode === 'grid' ? 'bg-surface text-primary' : 'text-muted hover:text-primary'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List table view"
            className={`rounded-md p-1.5 cursor-pointer transition-colors ${
              viewMode === 'list' ? 'bg-surface text-primary' : 'text-muted hover:text-primary'
            }`}
          >
            <ListIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </Card>

      {error && templates.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="text-sm font-medium text-primary">{error}</div>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadData}>
            Retry
          </Button>
        </Card>
      ) : initialLoading ? (
        <TemplateLibrarySkeleton cards={6} />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={<FileCode2 className="h-5 w-5" />}
          title="No document templates found"
          description="Create reusable agreement templates with smart fields and default legal clauses."
        />
      ) : (
        <LoadingOverlay loading={isRefreshing}>
          {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((t) => {
            const published = t.versions.find((v) => v.status === 'PUBLISHED');
            const latest = t.versions[0];
            const status = published ? 'PUBLISHED' : latest?.status || 'DRAFT';
            return (
              <Card key={t.id} hover className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                        <FileCode2 className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-primary truncate">{t.name}</h3>
                        <span className="font-mono text-[11px] text-muted">{t.code}</span>
                      </div>
                    </div>
                    <Badge className={TPL_STATUS_STYLE[status]}>{status}</Badge>
                  </div>
                  <p className="mt-3 text-xs text-secondary line-clamp-2">
                    {t.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-subtle pt-3 text-xs text-muted">
                  <span className="tabular-nums">{t.versions.length} version(s)</span>
                  <div className="flex items-center gap-2">
                    <PermissionGate permission="templates:manage">
                      <button
                        onClick={() => handleDuplicate(t.id)}
                        className="text-secondary hover:text-primary cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </PermissionGate>
                    <Link
                      to={`/templates/${t.id}/builder`}
                      className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Open Builder
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-subtle bg-elevated/60 text-[11px] font-medium uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Template Name</th>
                  <th className="px-4 py-2.5">Versions</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {templates.map((t) => {
                  const published = t.versions.find((v) => v.status === 'PUBLISHED');
                  const latest = t.versions[0];
                  const status = published ? 'PUBLISHED' : latest?.status || 'DRAFT';
                  return (
                    <tr key={t.id} className="hover:bg-hover/60 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs text-secondary">{t.code}</td>
                      <td className="px-4 py-2.5 font-medium text-primary">{t.name}</td>
                      <td className="px-4 py-2.5 text-xs text-secondary tabular-nums">
                        {t.versions.length}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge className={TPL_STATUS_STYLE[status]}>{status}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right space-x-2">
                        <PermissionGate permission="templates:manage">
                          <Button size="sm" variant="ghost" onClick={() => handleDuplicate(t.id)}>
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        </PermissionGate>
                        <Link
                          to={`/templates/${t.id}/builder`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          Open Builder
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
        </LoadingOverlay>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Document Template"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Template Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">Code *</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="STD_SOW_TEMPLATE"
              className="w-full rounded-lg border px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Contract Type
            </label>
            <select
              value={form.contractTypeId}
              onChange={(e) => setForm({ ...form, contractTypeId: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="">General / Any</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create & Open Builder</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function TemplateBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const [template, setTemplate] = useState<DocumentTemplate | null>(null);
  const [activeVersionId, setActiveVersionId] = useState('');
  const [contentJson, setContentJson] = useState<any>(null);
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [clauseIds, setClauseIds] = useState<string[]>([]);

  const [variables, setVariables] = useState<SmartVariable[]>([]);
  const [clauses, setClauses] = useState<ClauseItem[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const loadTemplate = async (preferredVersionId?: string) => {
    if (!id) return;
    const [tpl, vars, cls] = await Promise.all([
      templatesApi.getById(id),
      templatesApi.variableCatalog(),
      clausesApi.list({ status: 'PUBLISHED' }),
    ]);
    setTemplate(tpl);
    setVariables(vars);
    setClauses(cls);

    const target =
      (preferredVersionId ? tpl.versions.find((v) => v.id === preferredVersionId) : null) ||
      tpl.versions.find((v) => v.status === 'DRAFT' || v.status === 'REVIEW_READY') ||
      tpl.versions[0];

    if (target) {
      setActiveVersionId(target.id);
      setContentJson(target.contentJson);
      setHeaderText(target.headerText || '');
      setFooterText(target.footerText || '');
      setClauseIds(Array.isArray(target.clauseIds) ? target.clauseIds : []);
    }
  };

  useEffect(() => {
    loadTemplate();
  }, [id]);

  const activeVersion = template?.versions.find((v) => v.id === activeVersionId);
  const isEditable = activeVersion?.status === 'DRAFT' || activeVersion?.status === 'REVIEW_READY';

  const insertVariable = (key: string) => {
    if (!editor || !isEditable) return;
    editor.chain().focus().insertContent(`{{${key}}}`).run();
  };

  const handleSave = async () => {
    if (!template || !activeVersion) return;
    setSaving(true);
    try {
      await templatesApi.updateDraft(template.id, activeVersion.id, {
        contentJson,
        headerText: headerText || null,
        footerText: footerText || null,
        clauseIds,
      });
      dispatch(pushToast({ type: 'success', title: 'Template draft saved' }));
      await loadTemplate(activeVersion.id);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (status: TemplateStatus) => {
    if (!template || !activeVersion) return;
    try {
      if (isEditable && status !== 'ARCHIVED') {
        await templatesApi.updateDraft(template.id, activeVersion.id, {
          contentJson,
          headerText: headerText || null,
          footerText: footerText || null,
          clauseIds,
        });
      }
      await templatesApi.transitionStatus(template.id, activeVersion.id, status);
      dispatch(pushToast({ type: 'success', title: `Template status: ${status}` }));
      await loadTemplate(activeVersion.id);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleNewDraft = async () => {
    if (!template) return;
    const ver = await templatesApi.createNewDraft(template.id, activeVersion?.id);
    dispatch(pushToast({ type: 'success', title: `Draft v${ver.versionNumber} created` }));
    await loadTemplate(ver.id);
  };

  const handlePreview = async () => {
    if (!template || !activeVersion) return;
    const res = await templatesApi.preview(template.id, activeVersion.id, {});
    setPreviewData(res);
  };

  if (!template || !activeVersion) return <DraftingSkeleton />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/templates"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Templates
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-primary">{template.name}</h1>
            <Badge className={TPL_STATUS_STYLE[activeVersion.status]}>
              v{activeVersion.versionNumber} · {activeVersion.status}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeVersionId}
            onChange={(e) => loadTemplate(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
          >
            {template.versions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.versionNumber} ({v.status}) — {formatDateTime(v.createdAt)}
              </option>
            ))}
          </select>

          <Button variant="outline" onClick={handlePreview}>
            <Eye className="h-3.5 w-3.5" /> Preview
          </Button>

          {!isEditable ? (
            <PermissionGate permission="templates:manage">
              <Button onClick={handleNewDraft}>
                <CopyPlus className="h-3.5 w-3.5" /> Create New Draft
              </Button>
            </PermissionGate>
          ) : (
            <>
              <PermissionGate permission="templates:manage">
                <Button variant="outline" loading={saving} onClick={handleSave}>
                  Save Draft
                </Button>
              </PermissionGate>
              <PermissionGate permission="templates:publish">
                <Button onClick={() => handleTransition('PUBLISHED')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Publish Version
                </Button>
              </PermissionGate>
            </>
          )}

          {activeVersion.status === 'PUBLISHED' && (
            <PermissionGate permission="templates:publish">
              <Button variant="ghost" onClick={() => handleTransition('ARCHIVED')}>
                <Archive className="h-3.5 w-3.5" /> Archive
              </Button>
            </PermissionGate>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-secondary mb-1">
                Document Header
              </label>
              <input
                disabled={!isEditable}
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                placeholder="{{organization.legal_name}} — {{contract.reference_number}}"
                className="w-full rounded-lg border px-3 py-1.5 text-xs disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary mb-1">
                Document Footer
              </label>
              <input
                disabled={!isEditable}
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder="Confidential"
                className="w-full rounded-lg border px-3 py-1.5 text-xs disabled:opacity-60"
              />
            </div>
          </Card>

          <RichTextEditor
            contentJson={contentJson}
            onChange={setContentJson}
            readOnly={!isEditable}
            onEditorReady={setEditor}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card className="p-4 space-y-2.5">
            <h2 className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Smart Variables (Click to Insert)
            </h2>
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {variables.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  disabled={!isEditable}
                  onClick={() => insertVariable(v.key)}
                  className="w-full text-left rounded-lg border border-subtle bg-elevated/40 px-2.5 py-1.5 text-xs hover:border-accent/50 hover:bg-accent-soft/40 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-primary">{v.label}</div>
                  <div className="font-mono text-[10px] text-accent">{`{{${v.key}}}`}</div>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4 space-y-2.5">
            <h2 className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Associated Default Clauses
            </h2>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {clauses.map((cl) => {
                const checked = clauseIds.includes(cl.id);
                return (
                  <label
                    key={cl.id}
                    className="flex items-start gap-2 rounded-lg border border-subtle bg-elevated/30 px-2.5 py-2 text-xs cursor-pointer hover:bg-hover/40"
                  >
                    <input
                      type="checkbox"
                      disabled={!isEditable}
                      checked={checked}
                      onChange={() =>
                        setClauseIds((prev) =>
                          checked ? prev.filter((x) => x !== cl.id) : [...prev, cl.id]
                        )
                      }
                      className="mt-0.5 accent-[var(--accent-primary)]"
                    />
                    <span>
                      <strong className="font-medium text-primary">{cl.title}</strong>
                      <span className="block font-mono text-[10px] text-muted">{cl.code}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(previewData)}
        onClose={() => setPreviewData(null)}
        title={`Template Preview — ${previewData?.templateName} (v${previewData?.versionNumber})`}
        maxWidth="max-w-3xl"
      >
        {previewData && (
          <div className="space-y-3">
            <div className="text-xs text-secondary border-b border-subtle pb-2">
              Header: <strong className="text-primary">{previewData.headerText || '—'}</strong> ·
              Footer: <strong className="text-primary">{previewData.footerText || '—'}</strong>
            </div>
            <RichTextEditor contentJson={previewData.resolvedContent} readOnly />
          </div>
        )}
      </Modal>
    </div>
  );
}
