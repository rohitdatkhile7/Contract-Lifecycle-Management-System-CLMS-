import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FilePlus2,
  Plus,
  Search,
  Send,
  Save,
  ArrowLeft,
  Paperclip,
  Download,
  XCircle,
  GitBranch,
  FileEdit,
} from 'lucide-react';
import { contractsApi, counterpartiesApi, departmentsApi } from '../../api/domain.api';
import { formsApi, requestsApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  ContractPriority,
  ContractRequest,
  ContractRequestStatus,
  ContractType,
  Counterparty,
  Department,
  PaginationMeta,
  RequestFormField,
} from '../../types';
import { formatCurrency, formatDate, formatDateTime, formatFileSize } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  Modal,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { DynamicFormRenderer } from '../../components/forms/DynamicFormRenderer';

const REQ_STATUS_STYLE: Record<ContractRequestStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SUBMITTED: 'bg-sky-50 text-sky-700 border-sky-200',
  PROCESSING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_DRAFTING: 'bg-violet-50 text-violet-700 border-violet-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function RequestsListPage({ mineOnly = false }: { mineOnly?: boolean }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [items, setItems] = useState<ContractRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<ContractRequestStatus | ''>('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [contractTypes, setContractTypes] = useState<ContractType[]>([]);
  const [counterparties, setCounterparties] = useState<Counterparty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [formFields, setFormFields] = useState<RequestFormField[]>([]);
  const [selectedFormVersionId, setSelectedFormVersionId] = useState<string>('');
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [idemKey, setIdemKey] = useState('');

  const [reqForm, setReqForm] = useState({
    title: '',
    description: '',
    contractTypeId: '',
    counterpartyId: '',
    departmentId: '',
    priority: 'MEDIUM' as ContractPriority,
    estimatedValue: '',
    currency: 'USD',
    targetDate: '',
  });

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await requestsApi.list({
        page,
        limit: 15,
        ...(mineOnly ? { mine: 'true' } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(status ? { status } : {}),
      });
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, mineOnly, q, status]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const loadFormForContractType = async (typeId: string, typesList: ContractType[]) => {
    const ct = typesList.find((t) => t.id === typeId);
    if (!ct?.defaultForm?.id) {
      setFormFields([]);
      setSelectedFormVersionId('');
      return;
    }
    const form = await formsApi.getById(ct.defaultForm.id);
    const published = form.versions.find((v) => v.status === 'PUBLISHED');
    if (published) {
      setSelectedFormVersionId(published.id);
      setFormFields(published.fields);
    } else {
      setSelectedFormVersionId('');
      setFormFields([]);
    }
  };

  const openNewRequest = async () => {
    const [types, cps, depts] = await Promise.all([
      contractsApi.listTypes(),
      counterpartiesApi.list({ limit: 100 }),
      departmentsApi.list(),
    ]);
    setContractTypes(types);
    setCounterparties(cps.data);
    setDepartments(depts);
    const defaultType = types[0]?.id || '';
    setReqForm({
      title: '',
      description: '',
      contractTypeId: defaultType,
      counterpartyId: cps.data[0]?.id || '',
      departmentId: depts[0]?.id || '',
      priority: 'MEDIUM',
      estimatedValue: '',
      currency: 'USD',
      targetDate: '',
    });
    setFormValues({});
    setFieldErrors({});
    setIdemKey(`req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    if (defaultType) {
      await loadFormForContractType(defaultType, types);
    }
    setModalOpen(true);
  };

  const handleSaveOrSubmit = async (submitImmediately: boolean) => {
    setSubmitting(true);
    setFieldErrors({});
    try {
      const created = await requestsApi.create({
        title: reqForm.title,
        description: reqForm.description || undefined,
        contractTypeId: reqForm.contractTypeId,
        formVersionId: selectedFormVersionId || undefined,
        counterpartyId: reqForm.counterpartyId || null,
        departmentId: reqForm.departmentId || null,
        priority: reqForm.priority,
        estimatedValue: reqForm.estimatedValue ? Number(reqForm.estimatedValue) : null,
        currency: reqForm.currency,
        targetDate: reqForm.targetDate || null,
        formValues,
        idempotencyKey: idemKey,
        submitImmediately,
      });
      dispatch(
        pushToast({
          type: 'success',
          title: submitImmediately
            ? `Request ${created.requestNumber} submitted`
            : `Draft ${created.requestNumber} saved`,
        })
      );
      setModalOpen(false);
      navigate(`/requests/${created.id}`);
    } catch (err: any) {
      const details = err?.response?.data?.error?.details;
      if (Array.isArray(details)) {
        const errMap: Record<string, string> = {};
        details.forEach((d: any) => {
          if (d.fieldKey) errMap[d.fieldKey] = d.message;
        });
        setFieldErrors(errMap);
      }
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {mineOnly ? 'My Contract Requests' : 'Contract Requests & Intake'}
          </h1>
          <p className="text-sm text-slate-500">
            Self-service intake that automatically provisions repository contracts and starts drafting workflows.
          </p>
        </div>
        <PermissionGate permission="requests:create">
          <Button onClick={openNewRequest}>
            <Plus className="h-4 w-4" /> New Contract Request
          </Button>
        </PermissionGate>
      </div>

      <Card className="p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search requests by title or reference #..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ContractRequestStatus | '');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          {Object.keys(REQ_STATUS_STYLE).map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FilePlus2 className="h-6 w-6" />}
          title="No contract requests found"
          description="Initiate a self-service contract request to trigger dynamic intake forms and drafting workflows."
          action={
            <PermissionGate permission="requests:create">
              <Button onClick={openNewRequest}>
                <Plus className="h-4 w-4" /> Start Contract Request
              </Button>
            </PermissionGate>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Request #</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Assigned Owner</th>
                  <th className="px-4 py-3">Est. Value</th>
                  <th className="px-4 py-3">Request Status</th>
                  <th className="px-4 py-3">Linked Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {r.requestNumber}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <Link to={`/requests/${r.id}`} className="hover:text-indigo-600">
                        {r.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.contractType.code}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.requester.firstName} {r.requester.lastName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.assignedOwner
                        ? `${r.assignedOwner.firstName} ${r.assignedOwner.lastName}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {formatCurrency(r.estimatedValue, r.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={REQ_STATUS_STYLE[r.status]}>{r.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {r.contract ? (
                        <Link
                          to={`/contracts/${r.contract.id}`}
                          className="font-mono text-indigo-600 hover:underline"
                        >
                          {r.contract.contractNumber} ({r.contract.status})
                        </Link>
                      ) : (
                        <span className="text-slate-400">Pending submit</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Initiate Contract Request"
        subtitle="Select a contract type to load its configured intake form and drafting workflow."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contract Type *
              </label>
              <select
                value={reqForm.contractTypeId}
                onChange={async (e) => {
                  const typeId = e.target.value;
                  setReqForm({ ...reqForm, contractTypeId: typeId });
                  setFormValues({});
                  await loadFormForContractType(typeId, contractTypes);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {contractTypes.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Request Title *
              </label>
              <input
                value={reqForm.title}
                onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
                placeholder="e.g. Acme & Northstar Mutual NDA"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Counterparty
              </label>
              <select
                value={reqForm.counterpartyId}
                onChange={(e) => setReqForm({ ...reqForm, counterpartyId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {counterparties.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={reqForm.departmentId}
                onChange={(e) => setReqForm({ ...reqForm, departmentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estimated Value ({reqForm.currency})
              </label>
              <input
                type="number"
                value={reqForm.estimatedValue}
                onChange={(e) => setReqForm({ ...reqForm, estimatedValue: e.target.value })}
                placeholder="150000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business Summary
            </label>
            <textarea
              rows={2}
              value={reqForm.description}
              onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {formFields.length > 0 && (
            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  Intake Form Questions
                </h3>
                <span className="text-[11px] text-slate-400">Dynamic Conditional Rules Active</span>
              </div>
              <DynamicFormRenderer
                fields={formFields}
                values={{ ...formValues, estimated_spend: reqForm.estimatedValue }}
                onChange={setFormValues}
                errors={fieldErrors}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="outline"
              disabled={!reqForm.title.trim() || submitting}
              onClick={() => handleSaveOrSubmit(false)}
            >
              <Save className="h-4 w-4" /> Save Draft
            </Button>
            <Button
              disabled={!reqForm.title.trim() || submitting}
              loading={submitting}
              onClick={() => handleSaveOrSubmit(true)}
            >
              <Send className="h-4 w-4" /> Submit Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const [req, setReq] = useState<ContractRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [formValues, setFormValues] = useState<Record<string, any>>({});

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await requestsApi.getById(id);
      setReq(data);
      setFormValues(data.submission?.values || {});
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitDraft = async () => {
    if (!req) return;
    try {
      await requestsApi.submit(req.id, {
        idempotencyKey: `submit-${req.id}-${Date.now()}`,
        formValues,
      });
      dispatch(pushToast({ type: 'success', title: 'Request submitted & workflow started' }));
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleCancel = async () => {
    if (!req) return;
    try {
      await requestsApi.cancel(req.id);
      dispatch(pushToast({ type: 'info', title: 'Request cancelled' }));
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !req) return;
    try {
      await requestsApi.uploadAttachment(req.id, file);
      dispatch(pushToast({ type: 'success', title: 'Supporting attachment uploaded' }));
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleDownloadAttachment = async (attId: string, fileName: string) => {
    if (!req) return;
    const blob = await requestsApi.downloadAttachment(req.id, attId);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !req) return <LoadingSkeleton rows={7} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            to="/requests"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Requests
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold bg-slate-200/70 px-2 py-0.5 rounded">
              {req.requestNumber}
            </span>
            <Badge className={REQ_STATUS_STYLE[req.status]}>{req.status}</Badge>
            <Badge>{req.contractType.name}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{req.title}</h1>
          <p className="text-xs text-slate-500 mt-1">
            Requested by {req.requester.firstName} {req.requester.lastName} · Created{' '}
            {formatDateTime(req.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {req.status === 'DRAFT' && (
            <Button onClick={handleSubmitDraft}>
              <Send className="h-4 w-4" /> Submit Request
            </Button>
          )}
          {req.contract && (
            <Link
              to={`/contracts/${req.contract.id}/draft`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <FileEdit className="h-4 w-4" /> Open Drafting Workspace
            </Link>
          )}
          {!['COMPLETED', 'CANCELLED', 'REJECTED'].includes(req.status) && (
            <Button variant="outline" onClick={handleCancel}>
              <XCircle className="h-4 w-4 text-rose-600" /> Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Intake Details</h2>
            <p className="text-sm text-slate-600">{req.description || 'No summary provided.'}</p>
            <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-xs">
              <div>
                <div className="text-slate-500">Estimated Value</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {formatCurrency(req.estimatedValue, req.currency)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Assigned Owner</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {req.assignedOwner
                    ? `${req.assignedOwner.firstName} ${req.assignedOwner.lastName}`
                    : 'Unassigned'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Linked Contract</div>
                <div className="mt-0.5">
                  {req.contract ? (
                    <Link
                      to={`/contracts/${req.contract.id}`}
                      className="font-mono font-semibold text-indigo-600 hover:underline"
                    >
                      {req.contract.contractNumber} ({req.contract.status})
                    </Link>
                  ) : (
                    '—'
                  )}
                </div>
              </div>
            </div>

            {req.formVersion && req.formVersion.fields.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Submitted Intake Form (v{req.formVersion.versionNumber})
                </h3>
                <DynamicFormRenderer
                  fields={req.formVersion.fields}
                  values={formValues}
                  onChange={setFormValues}
                  readOnly={req.status !== 'DRAFT'}
                />
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-slate-500" /> Supporting Attachments
              </h2>
              <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                Upload File
                <input type="file" accept=".pdf,.doc,.docx" onChange={handleUploadAttachment} className="hidden" />
              </label>
            </div>
            {(req.attachments || []).length === 0 ? (
              <p className="text-xs text-slate-500">No supporting documents attached.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {req.attachments!.map((a) => (
                  <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                    <span>
                      <strong>{a.fileName}</strong> ({formatFileSize(a.fileSize)})
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDownloadAttachment(a.id, a.fileName)}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-indigo-600" /> Workflow Progress
            </h2>
            {(req.workflowInstances || []).length === 0 ? (
              <p className="text-xs text-slate-500">Workflow begins upon request submission.</p>
            ) : (
              req.workflowInstances!.map((inst) => (
                <div key={inst.id} className="space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-800">
                      {inst.workflowVersion.workflow.name} (v{inst.workflowVersion.versionNumber})
                    </span>
                    <Badge className="bg-indigo-50 text-indigo-700">{inst.status}</Badge>
                  </div>
                  <div className="space-y-1.5 border-l-2 border-indigo-200 pl-3">
                    {inst.stepInstances.map((si) => (
                      <div key={si.id} className="flex justify-between">
                        <span className="text-slate-700">{si.step.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">{si.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Request Timeline</h2>
            <div className="space-y-2.5">
              {(req.timeline || []).map((t) => (
                <div key={t.id} className="text-xs border-l-2 border-slate-200 pl-3">
                  <div className="font-mono font-semibold text-indigo-700">{t.action}</div>
                  <div className="text-slate-500">{formatDateTime(t.createdAt)}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
