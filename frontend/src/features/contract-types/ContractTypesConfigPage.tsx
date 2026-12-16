import { useEffect, useState } from 'react';
import { Edit3 } from 'lucide-react';
import { contractsApi } from '../../api/domain.api';
import {
  clausesApi,
  contractConfigApi,
  formsApi,
  templatesApi,
  workflowsApi,
} from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  ClauseItem,
  ContractType,
  DocumentTemplate,
  RequestForm,
  WorkflowDefinition,
} from '../../types';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
} from '../../components/ui/UiPrimitives';
import { TableSkeleton } from '../../components/skeletons';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

export function ContractTypesConfigPage() {
  const dispatch = useAppDispatch();
  const [types, setTypes] = useState<ContractType[]>([]);
  const [forms, setForms] = useState<RequestForm[]>([]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [clauses, setClauses] = useState<ClauseItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<ContractType | null>(null);
  const [cfg, setCfg] = useState({
    category: 'COMMERCIAL',
    description: '',
    defaultFormId: '',
    defaultTemplateId: '',
    defaultWorkflowId: '',
    defaultClauseIds: [] as string[],
    isActive: true,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [t, f, tpl, wf, cl] = await Promise.all([
        contractsApi.listTypes(true),
        formsApi.list().catch(() => []),
        templatesApi.list().catch(() => []),
        workflowsApi.list().catch(() => []),
        clausesApi.list({ status: 'PUBLISHED' }).catch(() => []),
      ]);
      setTypes(t);
      setForms(f);
      setTemplates(tpl);
      setWorkflows(wf);
      setClauses(cl);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openConfig = (ct: any) => {
    setEditing(ct);
    setCfg({
      category: ct.category || 'COMMERCIAL',
      description: ct.description || '',
      defaultFormId: ct.defaultFormId || '',
      defaultTemplateId: ct.defaultTemplateId || '',
      defaultWorkflowId: ct.defaultWorkflowId || '',
      defaultClauseIds: Array.isArray(ct.defaultClauseIds) ? ct.defaultClauseIds : [],
      isActive: ct.isActive,
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    try {
      await contractConfigApi.updateType(editing.id, {
        category: cfg.category,
        description: cfg.description || null,
        defaultFormId: cfg.defaultFormId || null,
        defaultTemplateId: cfg.defaultTemplateId || null,
        defaultWorkflowId: cfg.defaultWorkflowId || null,
        defaultClauseIds: cfg.defaultClauseIds,
        isActive: cfg.isActive,
      });
      dispatch(pushToast({ type: 'success', title: `${editing.name} configuration saved` }));
      setEditing(null);
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  if (loading) return <TableSkeleton rows={6} columns={6} showActions />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contract Types"
        subtitle="Bind each agreement category to its intake form, default document template, standard clauses, and drafting workflow."
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-subtle bg-elevated/60 text-[11px] font-medium uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-2.5">Contract Type</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Intake Form</th>
                <th className="px-4 py-2.5">Default Template</th>
                <th className="px-4 py-2.5">Drafting Workflow</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Configure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {types.map((ct: any) => (
                <tr key={ct.id} className="hover:bg-hover/60 transition-colors">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-primary">{ct.name}</div>
                    <div className="font-mono text-[11px] text-muted">{ct.code}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-secondary">
                    {ct.category || 'COMMERCIAL'}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-primary">
                    {ct.defaultForm?.name || <span className="text-muted">None</span>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-primary">
                    {ct.defaultTemplate?.name || <span className="text-muted">None</span>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-primary">
                    {ct.defaultWorkflow?.name || <span className="text-muted">Manual</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge
                      className={
                        ct.isActive
                          ? 'bg-success-soft text-success border-success/25'
                          : 'bg-elevated text-muted'
                      }
                    >
                      {ct.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <PermissionGate permission="contracts:configure">
                      <Button size="sm" variant="outline" onClick={() => openConfig(ct)}>
                        <Edit3 className="h-3.5 w-3.5" /> Configure
                      </Button>
                    </PermissionGate>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Configure ${editing?.name}`}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">Category</label>
              <input
                value={cfg.category}
                onChange={(e) => setCfg({ ...cfg, category: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-sm font-medium text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.isActive}
                onChange={(e) => setCfg({ ...cfg, isActive: e.target.checked })}
                className="accent-[var(--accent-primary)]"
              />
              Active for Requests & Creation
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Default Intake Form
              </label>
              <select
                value={cfg.defaultFormId}
                onChange={(e) => setCfg({ ...cfg, defaultFormId: e.target.value })}
                className="w-full rounded-lg border px-2.5 py-2 text-xs"
              >
                <option value="">None</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Default Template
              </label>
              <select
                value={cfg.defaultTemplateId}
                onChange={(e) => setCfg({ ...cfg, defaultTemplateId: e.target.value })}
                className="w-full rounded-lg border px-2.5 py-2 text-xs"
              >
                <option value="">None</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Default Workflow
              </label>
              <select
                value={cfg.defaultWorkflowId}
                onChange={(e) => setCfg({ ...cfg, defaultWorkflowId: e.target.value })}
                className="w-full rounded-lg border px-2.5 py-2 text-xs"
              >
                <option value="">None (Manual)</option>
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-2">
              Default Approved Clauses
            </label>
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 border border-subtle bg-elevated/40 rounded-lg p-3">
              {clauses.map((cl) => {
                const checked = cfg.defaultClauseIds.includes(cl.id);
                return (
                  <label
                    key={cl.id}
                    className="flex items-center gap-2 text-xs text-primary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCfg((p) => ({
                          ...p,
                          defaultClauseIds: checked
                            ? p.defaultClauseIds.filter((id) => id !== cl.id)
                            : [...p.defaultClauseIds, cl.id],
                        }))
                      }
                      className="accent-[var(--accent-primary)]"
                    />
                    <span className="truncate">{cl.title}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Configuration</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
