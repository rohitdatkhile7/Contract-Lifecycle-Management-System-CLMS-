import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Connection,
  Edge,
  Node,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  GitBranch,
  Plus,
  Copy,
  Edit3,
  CheckCircle2,
  ArrowLeft,
  CopyPlus,
  AlertCircle,
  RotateCw,
  XCircle,
  Trash2,
} from 'lucide-react';
import { departmentsApi, rolesApi, usersApi } from '../../api/domain.api';
import { workflowsApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  Department,
  Role,
  UserSummary,
  WorkflowAssignmentType,
  WorkflowDefinition,
  WorkflowInstance,
  WorkflowStepType,
} from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { Badge, Button, Card, LoadingSkeleton, Modal } from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

const STEP_PALETTE: Array<{ type: WorkflowStepType; label: string; color: string }> = [
  { type: 'START', label: 'Start', color: '#10b981' },
  { type: 'INTAKE_VALIDATION', label: 'Intake Validation', color: '#0ea5e9' },
  { type: 'ASSIGN_OWNER', label: 'Assign Owner', color: '#6366f1' },
  { type: 'DRAFTING_TASK', label: 'Drafting Task', color: '#8b5cf6' },
  { type: 'DATA_COLLECTION', label: 'Data Collection', color: '#f59e0b' },
  { type: 'DOCUMENT_GENERATION', label: 'Document Generation', color: '#3b82f6' },
  { type: 'MANUAL_REVIEW_PREP', label: 'Manual Review Prep', color: '#ec4899' },
  { type: 'CONDITIONAL_BRANCH', label: 'Conditional Branch', color: '#f97316' },
  { type: 'NOTIFICATION', label: 'Notification', color: '#14b8a6' },
  { type: 'END', label: 'End', color: '#64748b' },
];

export function WorkflowsListPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [instances, setInstances] = useState<WorkflowInstance[]>([]);
  const [tab, setTab] = useState<'definitions' | 'instances'>('definitions');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', description: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [wfs, insts] = await Promise.all([
        workflowsApi.list(),
        workflowsApi.listInstances(),
      ]);
      setWorkflows(wfs);
      setInstances(insts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await workflowsApi.create({
        name: form.name,
        code: form.code.toUpperCase(),
        description: form.description || undefined,
      });
      dispatch(pushToast({ type: 'success', title: 'Workflow created' }));
      setCreateOpen(false);
      navigate(`/workflows/${created.id}/builder`);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleDuplicate = async (id: string) => {
    await workflowsApi.duplicate(id);
    dispatch(pushToast({ type: 'success', title: 'Workflow duplicated' }));
    loadData();
  };

  const handleRetry = async (instanceId: string) => {
    await workflowsApi.retryInstance(instanceId);
    dispatch(pushToast({ type: 'success', title: 'Workflow retried' }));
    loadData();
  };

  const handleCancelInstance = async (instanceId: string) => {
    await workflowsApi.cancelInstance(instanceId);
    dispatch(pushToast({ type: 'info', title: 'Workflow cancelled' }));
    loadData();
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Workflow Automation
          </h1>
          <p className="text-sm text-slate-500">
            Configure visual drafting workflows, conditional routing, and monitor active instances.
          </p>
        </div>
        <PermissionGate permission="workflows:manage">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Workflow
          </Button>
        </PermissionGate>
      </div>

      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        <button
          onClick={() => setTab('definitions')}
          className={`pb-3 border-b-2 cursor-pointer ${
            tab === 'definitions'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500'
          }`}
        >
          Workflow Definitions ({workflows.length})
        </button>
        <button
          onClick={() => setTab('instances')}
          className={`pb-3 border-b-2 cursor-pointer ${
            tab === 'instances'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500'
          }`}
        >
          Execution Instances ({instances.length})
        </button>
      </div>

      {tab === 'definitions' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workflows.map((wf) => {
            const published = wf.versions.find((v) => v.status === 'PUBLISHED');
            return (
              <Card key={wf.id} className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <GitBranch className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{wf.name}</h3>
                        <span className="font-mono text-xs text-slate-400">{wf.code}</span>
                      </div>
                    </div>
                    <Badge
                      className={
                        published
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }
                    >
                      {published ? `v${published.versionNumber} Published` : 'Draft'}
                    </Badge>
                  </div>
                  <p className="mt-3 text-xs text-slate-600 line-clamp-2">
                    {wf.description || 'No description'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{wf.versions[0]?.steps.length || 0} steps</span>
                  <div className="flex items-center gap-2">
                    <PermissionGate permission="workflows:manage">
                      <button
                        onClick={() => handleDuplicate(wf.id)}
                        className="text-slate-500 hover:text-slate-800 cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </PermissionGate>
                    <Link
                      to={`/workflows/${wf.id}/builder`}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Visual Builder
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
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Workflow</th>
                  <th className="px-4 py-3">Contract / Request</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Steps Executed</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {instances.map((inst) => (
                  <tr key={inst.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {inst.workflowVersion.workflow.name} (v{inst.workflowVersion.versionNumber})
                    </td>
                    <td className="px-4 py-3">
                      {inst.contract ? (
                        <Link
                          to={`/contracts/${inst.contract.id}`}
                          className="font-mono text-indigo-600 hover:underline"
                        >
                          {inst.contract.contractNumber} — {inst.contract.title}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge>{inst.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{inst.stepInstances.length}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDateTime(inst.startedAt)}</td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <PermissionGate permission="workflows:execute">
                        {inst.status === 'FAILED' && (
                          <Button size="sm" variant="outline" onClick={() => handleRetry(inst.id)}>
                            <RotateCw className="h-3.5 w-3.5" /> Retry
                          </Button>
                        )}
                        {(inst.status === 'RUNNING' || inst.status === 'WAITING_TASK') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCancelInstance(inst.id)}
                          >
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        )}
                      </PermissionGate>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Workflow" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Workflow Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="PROCUREMENT_DRAFT_WF"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create & Open Visual Canvas</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function WorkflowBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const [workflow, setWorkflow] = useState<WorkflowDefinition | null>(null);
  const [activeVersionId, setActiveVersionId] = useState('');
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const loadWorkflow = useCallback(async (preferredVersionId?: string) => {
    if (!id) return;
    const [wf, u, r, d] = await Promise.all([
      workflowsApi.getById(id),
      usersApi.list({ limit: 100 }).catch(() => ({ data: [] })),
      rolesApi.listRoles().catch(() => []),
      departmentsApi.list().catch(() => []),
    ]);
    setWorkflow(wf);
    setUsers(u.data);
    setRoles(r);
    setDepartments(d);

    const ver =
      (preferredVersionId ? wf.versions.find((v) => v.id === preferredVersionId) : null) ||
      wf.versions.find((v) => v.status === 'DRAFT') ||
      wf.versions[0];

    if (ver) {
      setActiveVersionId(ver.id);
      const rfNodes: Node[] = ver.steps.map((s) => ({
        id: s.stepKey,
        position: { x: s.positionX, y: s.positionY },
        data: {
          label: `${s.name}\n[${s.stepType}]`,
          step: s,
        },
        style: {
          borderRadius: 10,
          border: '1.5px solid #cbd5e1',
          background: '#ffffff',
          padding: 10,
          fontSize: 12,
          fontWeight: 600,
          width: 185,
        },
      }));

      const rfEdges: Edge[] = ver.transitions.map((t, idx) => ({
        id: t.id || `edge-${idx}`,
        source: t.sourceStep?.stepKey || t.sourceStepKey || '',
        target: t.targetStep?.stepKey || t.targetStepKey || '',
        label: t.label || '',
        markerEnd: { type: MarkerType.ArrowClosed },
        data: {
          conditionRule: t.conditions?.[0]?.ruleJson || t.conditionRule || null,
          priority: t.priority,
        },
      }));

      setNodes(rfNodes);
      setEdges(rfEdges);
      setValidationErrors([]);
    }
  }, [id, setNodes, setEdges]);

  useEffect(() => {
    loadWorkflow();
  }, [loadWorkflow]);

  const activeVersion = workflow?.versions.find((v) => v.id === activeVersionId);
  const isDraft = activeVersion?.status === 'DRAFT';

  const onConnect = useCallback(
    (params: Connection) => {
      if (!isDraft) return;
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            label: 'Next',
            markerEnd: { type: MarkerType.ArrowClosed },
            data: { conditionRule: null, priority: eds.length },
          },
          eds
        )
      );
    },
    [isDraft, setEdges]
  );

  const addNode = (stepType: WorkflowStepType, label: string) => {
    if (!isDraft) return;
    const key = `${stepType.toLowerCase()}_${Date.now().toString().slice(-4)}`;
    const newStep = {
      stepKey: key,
      name: label,
      stepType,
      instructions: '',
      assignmentType: 'CONTRACT_OWNER' as WorkflowAssignmentType,
      assignmentConfig: {},
      dueDays: stepType === 'DRAFTING_TASK' ? 5 : null,
      config: {},
      positionX: 180 + (nodes.length % 4) * 120,
      positionY: 120 + (nodes.length % 3) * 90,
      displayOrder: nodes.length,
    };
    setNodes((nds) => [
      ...nds,
      {
        id: key,
        position: { x: newStep.positionX, y: newStep.positionY },
        data: { label: `${label}\n[${stepType}]`, step: newStep },
        style: {
          borderRadius: 10,
          border: '1.5px solid #cbd5e1',
          background: '#ffffff',
          padding: 10,
          fontSize: 12,
          fontWeight: 600,
          width: 185,
        },
      },
    ]);
    setSelectedNodeId(key);
    setSelectedEdgeId(null);
  };

  const buildGraphPayload = () => ({
    viewport: {},
    steps: nodes.map((n, idx) => {
      const s = (n.data as any).step;
      return {
        stepKey: n.id,
        name: s.name,
        stepType: s.stepType,
        instructions: s.instructions || null,
        assignmentType: s.assignmentType || 'CONTRACT_OWNER',
        assignmentConfig: s.assignmentConfig || {},
        dueDays: s.dueDays ? Number(s.dueDays) : null,
        config: s.config || {},
        positionX: n.position.x,
        positionY: n.position.y,
        displayOrder: idx,
      };
    }),
    transitions: edges.map((e, idx) => ({
      sourceStepKey: e.source,
      targetStepKey: e.target,
      label: typeof e.label === 'string' ? e.label : null,
      priority: (e.data as any)?.priority ?? idx,
      conditionRule: (e.data as any)?.conditionRule || null,
    })),
  });

  const handleSaveDraft = async () => {
    if (!workflow || !activeVersion) return;
    setSaving(true);
    try {
      await workflowsApi.updateDraft(workflow.id, activeVersion.id, buildGraphPayload());
      dispatch(pushToast({ type: 'success', title: 'Workflow graph saved' }));
      await loadWorkflow(activeVersion.id);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleValidate = async () => {
    if (!workflow || !activeVersion) return;
    await workflowsApi.updateDraft(workflow.id, activeVersion.id, buildGraphPayload());
    const res = await workflowsApi.validateGraph(workflow.id, activeVersion.id);
    setValidationErrors(res.errors);
    if (res.valid) {
      dispatch(pushToast({ type: 'success', title: 'Workflow graph is valid' }));
    } else {
      dispatch(pushToast({ type: 'error', title: 'Validation found structural issues' }));
    }
  };

  const handlePublish = async () => {
    if (!workflow || !activeVersion) return;
    try {
      await workflowsApi.updateDraft(workflow.id, activeVersion.id, buildGraphPayload());
      await workflowsApi.publish(workflow.id, activeVersion.id);
      dispatch(pushToast({ type: 'success', title: `Workflow v${activeVersion.versionNumber} published` }));
      await loadWorkflow(activeVersion.id);
    } catch (err: any) {
      const errs = err?.response?.data?.error?.details;
      if (Array.isArray(errs)) setValidationErrors(errs);
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleCloneDraft = async () => {
    if (!workflow) return;
    const ver = await workflowsApi.cloneToDraft(workflow.id, activeVersion?.id);
    dispatch(pushToast({ type: 'success', title: `Draft v${ver.versionNumber} created` }));
    await loadWorkflow(ver.id);
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedStep = (selectedNode?.data as any)?.step;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);

  const updateSelectedStep = (patch: Record<string, any>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id !== selectedNodeId) return n;
        const nextStep = { ...(n.data as any).step, ...patch };
        return {
          ...n,
          data: {
            ...n.data,
            label: `${nextStep.name}\n[${nextStep.stepType}]`,
            step: nextStep,
          },
        };
      })
    );
  };

  if (!workflow) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/workflows"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Workflows
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900">{workflow.name}</h1>
            {activeVersion && (
              <Badge>
                v{activeVersion.versionNumber} · {activeVersion.status}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeVersionId}
            onChange={(e) => loadWorkflow(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {workflow.versions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.versionNumber} ({v.status})
              </option>
            ))}
          </select>

          {!isDraft ? (
            <PermissionGate permission="workflows:manage">
              <Button onClick={handleCloneDraft}>
                <CopyPlus className="h-4 w-4" /> New Draft Version
              </Button>
            </PermissionGate>
          ) : (
            <>
              <Button variant="outline" onClick={handleValidate}>
                Validate Graph
              </Button>
              <PermissionGate permission="workflows:manage">
                <Button variant="outline" loading={saving} onClick={handleSaveDraft}>
                  Save Draft
                </Button>
              </PermissionGate>
              <PermissionGate permission="workflows:publish">
                <Button onClick={handlePublish}>
                  <CheckCircle2 className="h-4 w-4" /> Publish
                </Button>
              </PermissionGate>
            </>
          )}
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4" /> Workflow Validation Issues:
          </div>
          <ul className="list-disc list-inside">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Step Palette */}
        <Card className="lg:col-span-2 p-3 h-fit space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Step Palette
          </div>
          {STEP_PALETTE.map((st) => (
            <button
              key={st.type}
              disabled={!isDraft}
              onClick={() => addNode(st.type, st.label)}
              className="w-full text-left rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
            >
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: st.color }} />
              <span className="truncate">{st.label}</span>
            </button>
          ))}
        </Card>

        {/* Visual Canvas */}
        <Card className="lg:col-span-7 h-[560px] overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={isDraft ? onNodesChange : undefined}
            onEdgesChange={isDraft ? onEdgesChange : undefined}
            onConnect={onConnect}
            onNodeClick={(_e, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
            }}
            onEdgeClick={(_e, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </Card>

        {/* Property Inspector */}
        <Card className="lg:col-span-3 p-4 h-fit space-y-3 text-xs">
          <div className="font-semibold uppercase tracking-wider text-slate-500">
            Properties
          </div>

          {selectedStep ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge>{selectedStep.stepType}</Badge>
                {isDraft && (
                  <button
                    onClick={() => {
                      setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
                      setEdges((eds) =>
                        eds.filter(
                          (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
                        )
                      );
                      setSelectedNodeId(null);
                    }}
                    className="text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Step Name</label>
                <input
                  disabled={!isDraft}
                  value={selectedStep.name}
                  onChange={(e) => updateSelectedStep({ name: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Assignment Method
                </label>
                <select
                  disabled={!isDraft}
                  value={selectedStep.assignmentType}
                  onChange={(e) =>
                    updateSelectedStep({
                      assignmentType: e.target.value as WorkflowAssignmentType,
                    })
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                >
                  <option value="CONTRACT_OWNER">Contract Owner</option>
                  <option value="REQUESTER">Requester</option>
                  <option value="SPECIFIC_USER">Specific User</option>
                  <option value="ROLE">Role</option>
                  <option value="DEPARTMENT">Department</option>
                </select>
              </div>

              {selectedStep.assignmentType === 'SPECIFIC_USER' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target User</label>
                  <select
                    disabled={!isDraft}
                    value={selectedStep.assignmentConfig?.userId || ''}
                    onChange={(e) =>
                      updateSelectedStep({ assignmentConfig: { userId: e.target.value } })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedStep.assignmentType === 'ROLE' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Role</label>
                  <select
                    disabled={!isDraft}
                    value={selectedStep.assignmentConfig?.roleId || ''}
                    onChange={(e) =>
                      updateSelectedStep({ assignmentConfig: { roleId: e.target.value } })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="">Select role...</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedStep.assignmentType === 'DEPARTMENT' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Target Department
                  </label>
                  <select
                    disabled={!isDraft}
                    value={selectedStep.assignmentConfig?.departmentId || ''}
                    onChange={(e) =>
                      updateSelectedStep({ assignmentConfig: { departmentId: e.target.value } })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Due Days</label>
                <input
                  type="number"
                  disabled={!isDraft}
                  value={selectedStep.dueDays || ''}
                  onChange={(e) =>
                    updateSelectedStep({
                      dueDays: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Task Instructions
                </label>
                <textarea
                  rows={3}
                  disabled={!isDraft}
                  value={selectedStep.instructions || ''}
                  onChange={(e) => updateSelectedStep({ instructions: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
          ) : selectedEdge ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Transition / Branch</span>
                {isDraft && (
                  <button
                    onClick={() => {
                      setEdges((eds) => eds.filter((e) => e.id !== selectedEdgeId));
                      setSelectedEdgeId(null);
                    }}
                    className="text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Branch Label</label>
                <input
                  disabled={!isDraft}
                  value={typeof selectedEdge.label === 'string' ? selectedEdge.label : ''}
                  onChange={(e) =>
                    setEdges((eds) =>
                      eds.map((ed) =>
                        ed.id === selectedEdgeId ? { ...ed, label: e.target.value } : ed
                      )
                    )
                  }
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Branch Condition (IF field op value)
                </label>
                <div className="grid grid-cols-3 gap-1">
                  <input
                    disabled={!isDraft}
                    placeholder="contract_value"
                    value={(selectedEdge.data as any)?.conditionRule?.field || ''}
                    onChange={(e) =>
                      setEdges((eds) =>
                        eds.map((ed) =>
                          ed.id === selectedEdgeId
                            ? {
                                ...ed,
                                data: {
                                  ...ed.data,
                                  conditionRule: e.target.value
                                    ? {
                                        field: e.target.value,
                                        operator:
                                          (ed.data as any)?.conditionRule?.operator || 'gt',
                                        value: (ed.data as any)?.conditionRule?.value ?? '',
                                      }
                                    : null,
                                },
                              }
                            : ed
                        )
                      )
                    }
                    className="rounded border border-slate-300 px-1.5 py-1 font-mono"
                  />
                  <select
                    disabled={!isDraft}
                    value={(selectedEdge.data as any)?.conditionRule?.operator || 'eq'}
                    onChange={(e) =>
                      setEdges((eds) =>
                        eds.map((ed) =>
                          ed.id === selectedEdgeId
                            ? {
                                ...ed,
                                data: {
                                  ...ed.data,
                                  conditionRule: {
                                    field: (ed.data as any)?.conditionRule?.field || 'contract_value',
                                    operator: e.target.value,
                                    value: (ed.data as any)?.conditionRule?.value ?? '',
                                  },
                                },
                              }
                            : ed
                        )
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-1 py-1"
                  >
                    <option value="eq">=</option>
                    <option value="neq">!=</option>
                    <option value="gt">&gt;</option>
                    <option value="lt">&lt;</option>
                  </select>
                  <input
                    disabled={!isDraft}
                    placeholder="500000"
                    value={(selectedEdge.data as any)?.conditionRule?.value ?? ''}
                    onChange={(e) =>
                      setEdges((eds) =>
                        eds.map((ed) =>
                          ed.id === selectedEdgeId
                            ? {
                                ...ed,
                                data: {
                                  ...ed.data,
                                  conditionRule: {
                                    field: (ed.data as any)?.conditionRule?.field || 'contract_value',
                                    operator:
                                      (ed.data as any)?.conditionRule?.operator || 'gt',
                                    value: e.target.value,
                                  },
                                },
                              }
                            : ed
                        )
                      )
                    }
                    className="rounded border border-slate-300 px-1.5 py-1"
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-slate-500">
              Click any node or edge on the canvas to configure assignments, due days, or conditional transitions.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
