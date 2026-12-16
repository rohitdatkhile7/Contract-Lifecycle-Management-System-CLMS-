import { useEffect, useState } from 'react';
import { Settings2, Edit3 } from 'lucide-react';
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
import { Badge, Button, Card, LoadingSkeleton, Modal } from '../../components/ui/UiPrimitives';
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

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-indigo-600" /> Contract Type Lifecycle Configuration
        </h1>
        <p className="text-sm text-slate-500">
          Bind each contract type to its intake form, default document template, standard clauses, and drafting workflow.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Contract Type</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Intake Form</th>
                <th className="px-4 py-3">Default Template</th>
                <th className="px-4 py-3">Drafting Workflow</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Configure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {types.map((ct: any) => (
                <tr key={ct.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{ct.name}</div>
                    <div className="font-mono text-xs text-slate-400">{ct.code}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{ct.category || 'COMMERCIAL'}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {ct.defaultForm?.name || <span className="text-slate-400">None</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {ct.defaultTemplate?.name || <span className="text-slate-400">None</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {ct.defaultWorkflow?.name || <span className="text-slate-400">Manual</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      className={
                        ct.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500'
                      }
                    >
                      {ct.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                value={cfg.category}
                onChange={(e) => setCfg({ ...cfg, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.isActive}
                onChange={(e) => setCfg({ ...cfg, isActive: e.target.checked })}
              />
              Active for Requests & Creation
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Intake Form
              </label>
              <select
                value={cfg.defaultFormId}
                onChange={(e) => setCfg({ ...cfg, defaultFormId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Template
              </label>
              <select
                value={cfg.defaultTemplateId}
                onChange={(e) => setCfg({ ...cfg, defaultTemplateId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Workflow
              </label>
              <select
                value={cfg.defaultWorkflowId}
                onChange={(e) => setCfg({ ...cfg, defaultWorkflowId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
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
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Default Approved Clauses
            </label>
            <div className="max-h-40 overflow-y-auto grid grid-cols-2 gap-1.5 border border-slate-200 rounded-lg p-3">
              {clauses.map((cl) => {
                const checked = cfg.defaultClauseIds.includes(cl.id);
                return (
                  <label key={cl.id} className="flex items-center gap-2 text-xs cursor-pointer">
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
