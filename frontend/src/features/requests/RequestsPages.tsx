import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  Plus,
  Search,
  Send,
  Save,
  ArrowLeft,
  ArrowRight,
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
import {
  REQUEST_STATUS_STYLE,
  formatCurrency,
  formatDateTime,
  formatFileSize,
} from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  PaginationBar,
  Stepper,
} from '../../components/ui/UiPrimitives';
import { ContractDetailSkeleton, TableSkeleton } from '../../components/skeletons';
import { LoadingOverlay, ProgressLoader } from '../../components/loaders';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { DynamicFormRenderer } from '../../components/forms/DynamicFormRenderer';

const WIZARD_STEPS = ['Agreement Scope', 'Intake Questions', 'Review & Submit'];

export function RequestsListPage({ mineOnly = false }: { mineOnly?: boolean }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<ContractRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const { initialLoading, isRefreshing, error, runLoad } = usePageLoading(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<ContractRequestStatus | ''>('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState(0);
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
    await runLoad(
      async () => {
        const res = await requestsApi.list({
          page,
          limit: 15,
          ...(mineOnly ? { mine: 'true' } : {}),
          ...(q.trim() ? { q: q.trim() } : {}),
          ...(status ? { status } : {}),
        });
        setItems(res.data);
        setMeta(res.meta);
      },
      (err) => getApiErrorMessage(err, 'Failed to load contract requests')
    );
  }, [page, mineOnly, q, status, runLoad]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const loadFormForContractType = useCallback(async (typeId: string, typesList: ContractType[]) => {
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
  }, []);

  const openNewRequest = useCallback(async () => {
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
    setStep(0);
    setIdemKey(`req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    if (defaultType) {
      await loadFormForContractType(defaultType, types);
    }
    setModalOpen(true);
  }, [loadFormForContractType]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNewRequest();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, openNewRequest]);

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
        if (Object.keys(errMap).length > 0) setStep(1);
      }
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedType = contractTypes.find((t) => t.id === reqForm.contractTypeId);
  const selectedCp = counterparties.find((c) => c.id === reqForm.counterpartyId);
  const selectedDept = departments.find((d) => d.id === reqForm.departmentId);

  return (
    <div className="space-y-5">
      <PageHeader
        title={mineOnly ? 'My Requests' : 'Contract Requests'}
        subtitle="Self-service intake that automatically provisions repository contracts and starts drafting workflows."
        actions={
          <PermissionGate permission="requests:create">
            <Button onClick={openNewRequest}>
              <Plus className="h-4 w-4" /> New Contract Request
            </Button>
          </PermissionGate>
        }
      />

      <Card className="p-3.5 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search requests by title or reference #..."
            className="w-full rounded-lg border py-1.5 pl-8.5 pr-3 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ContractRequestStatus | '');
            setPage(1);
          }}
          className="rounded-lg border px-3 py-1.5 text-sm"
        >
          <option value="">All Statuses</option>
          {Object.keys(REQUEST_STATUS_STYLE).map((k) => (
            <option key={k} value={k}>
              {k.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </Card>

      {error && items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="text-sm font-medium text-primary">{error}</div>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadList}>
            Retry
          </Button>
        </Card>
      ) : initialLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FilePlus2 className="h-5 w-5" />}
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
        <LoadingOverlay loading={isRefreshing}>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-subtle bg-elevated/60 text-[11px] font-medium uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Request #</th>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Requester</th>
                  <th className="px-4 py-2.5">Assigned Owner</th>
                  <th className="px-4 py-2.5">Est. Value</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Linked Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {items.map((r) => {
                  return (
                    <tr key={r.id} className="hover:bg-hover/60 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs text-secondary tabular-nums whitespace-nowrap">
                        {r.requestNumber}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-primary">
                        <Link to={`/requests/${r.id}`} className="hover:text-accent transition-colors">
                          {r.title}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-secondary whitespace-nowrap">
                        {r.contractType.code}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-secondary whitespace-nowrap">
                        {r.requester.firstName} {r.requester.lastName}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-secondary whitespace-nowrap">
                        {r.assignedOwner
                          ? `${r.assignedOwner.firstName} ${r.assignedOwner.lastName}`
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-primary tabular-nums whitespace-nowrap">
                        {formatCurrency(r.estimatedValue, r.currency)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Badge className={REQUEST_STATUS_STYLE[r.status]}>
                          {r.status.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                        {r.contract ? (
                          <Link
                            to={`/contracts/${r.contract.id}`}
                            className="font-mono text-accent hover:underline"
                          >
                            {r.contract.contractNumber} ({r.contract.status})
                          </Link>
                        ) : (
                          <span className="text-muted">Pending submit</span>
                        )}
                      </td>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Initiate Contract Request"
        subtitle="Select a contract type to load its configured intake form and drafting workflow."
        maxWidth="max-w-3xl"
      >
        <div className="mb-5 border-b border-subtle pb-3">
          <Stepper
            steps={WIZARD_STEPS}
            currentStep={step}
            onStepClick={(idx) => {
              if (idx <= step || reqForm.title.trim()) setStep(idx);
            }}
          />
        </div>

        <div className="space-y-4">
          {step === 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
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
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  >
                    {contractTypes.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    Request Title *
                  </label>
                  <input
                    value={reqForm.title}
                    onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
                    placeholder="e.g. Acme & Northstar Mutual NDA"
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    Counterparty
                  </label>
                  <select
                    value={reqForm.counterpartyId}
                    onChange={(e) => setReqForm({ ...reqForm, counterpartyId: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  >
                    {counterparties.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    Department
                  </label>
                  <select
                    value={reqForm.departmentId}
                    onChange={(e) => setReqForm({ ...reqForm, departmentId: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    Estimated Value ({reqForm.currency})
                  </label>
                  <input
                    type="number"
                    value={reqForm.estimatedValue}
                    onChange={(e) => setReqForm({ ...reqForm, estimatedValue: e.target.value })}
                    placeholder="150000"
                    className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Business Summary
                </label>
                <textarea
                  rows={3}
                  value={reqForm.description}
                  onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })}
                  placeholder="Describe business purpose, deliverables, or urgency..."
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          {step === 1 && (
            <div>
              {formFields.length === 0 ? (
                <div className="rounded-xl border border-subtle bg-elevated/50 p-6 text-center text-xs text-secondary">
                  No additional dynamic intake questions are configured for{' '}
                  <strong className="text-primary">{selectedType?.name || 'this type'}</strong>.
                  Proceed to Review & Submit.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-accent">
                      Dynamic Intake Questions
                    </h3>
                    <span className="text-[11px] text-muted">Conditional rules active</span>
                  </div>
                  <DynamicFormRenderer
                    fields={formFields}
                    values={{ ...formValues, estimated_spend: reqForm.estimatedValue }}
                    onChange={setFormValues}
                    errors={fieldErrors}
                  />
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="rounded-xl border border-subtle bg-elevated/50 p-4 space-y-2.5 text-xs">
              <div className="text-sm font-medium text-primary">Request Submission Summary</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <span className="text-muted">Title:</span>{' '}
                  <span className="font-medium text-primary">{reqForm.title || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Contract Type:</span>{' '}
                  <span className="font-medium text-primary">{selectedType?.name || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Counterparty:</span>{' '}
                  <span className="font-medium text-primary">{selectedCp?.name || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Department:</span>{' '}
                  <span className="font-medium text-primary">{selectedDept?.name || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Estimated Value:</span>{' '}
                  <span className="font-medium text-primary tabular-nums">
                    {reqForm.estimatedValue
                      ? formatCurrency(Number(reqForm.estimatedValue), reqForm.currency)
                      : 'Not specified'}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-subtle pt-4">
            <div>
              {step > 0 && (
                <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="outline"
                disabled={!reqForm.title.trim() || submitting}
                onClick={() => handleSaveOrSubmit(false)}
              >
                <Save className="h-3.5 w-3.5" /> Save Draft
              </Button>
              {step < WIZARD_STEPS.length - 1 ? (
                <Button
                  disabled={!reqForm.title.trim()}
                  onClick={() => setStep((s) => s + 1)}
                >
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button
                  disabled={!reqForm.title.trim() || submitting}
                  loading={submitting}
                  onClick={() => handleSaveOrSubmit(true)}
                >
                  <Send className="h-3.5 w-3.5" /> Submit Request
                </Button>
              )}
            </div>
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
  const { initialLoading, error, runLoad } = usePageLoading(true);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [attUploading, setAttUploading] = useState(false);
  const [attProgress, setAttProgress] = useState(0);

  const loadData = useCallback(async () => {
    if (!id) return;
    await runLoad(
      async () => {
        const data = await requestsApi.getById(id);
        setReq(data);
        setFormValues(data.submission?.values || {});
      },
      (err) => getApiErrorMessage(err, 'Failed to load request details')
    );
  }, [id, runLoad]);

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
    setAttUploading(true);
    setAttProgress(0);
    try {
      await requestsApi.uploadAttachment(req.id, file, setAttProgress);
      dispatch(pushToast({ type: 'success', title: 'Supporting attachment uploaded' }));
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setAttUploading(false);
      setAttProgress(0);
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

  if (initialLoading) return <ContractDetailSkeleton />;

  if (error && !req) {
    return (
      <Card className="p-8 text-center">
        <div className="text-sm font-medium text-primary">{error}</div>
        <Button variant="outline" size="sm" className="mt-3" onClick={loadData}>
          Retry
        </Button>
      </Card>
    );
  }

  if (!req) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            to="/requests"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Requests
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium border border-subtle bg-elevated px-2 py-0.5 rounded-md text-secondary tabular-nums">
              {req.requestNumber}
            </span>
            <Badge className={REQUEST_STATUS_STYLE[req.status]}>
              {req.status.replace(/_/g, ' ')}
            </Badge>
            <Badge>{req.contractType.name}</Badge>
          </div>
          <h1 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-primary">
            {req.title}
          </h1>
          <p className="text-xs text-secondary mt-1 tabular-nums">
            Requested by {req.requester.firstName} {req.requester.lastName} · Created{' '}
            {formatDateTime(req.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {req.status === 'DRAFT' && (
            <Button onClick={handleSubmitDraft}>
              <Send className="h-3.5 w-3.5" /> Submit Request
            </Button>
          )}
          {req.contract && (
            <Link
              to={`/contracts/${req.contract.id}/draft`}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <FileEdit className="h-3.5 w-3.5" /> Open Drafting Workspace
            </Link>
          )}
          {!['COMPLETED', 'CANCELLED', 'REJECTED'].includes(req.status) && (
            <Button variant="outline" onClick={handleCancel}>
              <XCircle className="h-3.5 w-3.5 text-danger" /> Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-primary">Intake Details</h2>
            <p className="text-xs sm:text-sm text-secondary leading-relaxed">
              {req.description || 'No business summary provided.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-subtle pt-4 text-xs">
              <div>
                <div className="text-muted">Estimated Value</div>
                <div className="font-semibold text-primary mt-0.5 tabular-nums">
                  {formatCurrency(req.estimatedValue, req.currency)}
                </div>
              </div>
              <div>
                <div className="text-muted">Assigned Owner</div>
                <div className="font-medium text-primary mt-0.5">
                  {req.assignedOwner
                    ? `${req.assignedOwner.firstName} ${req.assignedOwner.lastName}`
                    : 'Unassigned'}
                </div>
              </div>
              <div>
                <div className="text-muted">Linked Contract</div>
                <div className="mt-0.5">
                  {req.contract ? (
                    <Link
                      to={`/contracts/${req.contract.id}`}
                      className="font-mono font-medium text-accent hover:underline"
                    >
                      {req.contract.contractNumber} ({req.contract.status})
                    </Link>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </div>
              </div>
            </div>

            {req.formVersion && req.formVersion.fields.length > 0 && (
              <div className="border-t border-subtle pt-4">
                <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted mb-3">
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

          <Card className="p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-secondary" /> Supporting Attachments
              </h2>
              <label className="cursor-pointer rounded-lg border border-strong bg-elevated px-3 py-1.5 text-xs font-medium text-primary hover:bg-hover transition-colors">
                Upload File
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleUploadAttachment}
                  className="sr-only"
                />
              </label>
            </div>
            {attUploading && (
              <ProgressLoader progress={attProgress} label="Uploading attachment..." />
            )}
            {(req.attachments || []).length === 0 ? (
              <p className="text-xs text-secondary">No supporting documents attached.</p>
            ) : (
              <div className="divide-y divide-subtle">
                {req.attachments!.map((a) => (
                  <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-primary">
                      <strong>{a.fileName}</strong>{' '}
                      <span className="text-muted tabular-nums">({formatFileSize(a.fileSize)})</span>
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

        <div className="space-y-5">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-accent" /> Workflow Progress
            </h2>
            {(req.workflowInstances || []).length === 0 ? (
              <p className="text-xs text-secondary">Workflow begins upon request submission.</p>
            ) : (
              req.workflowInstances!.map((inst) => (
                <div key={inst.id} className="space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-primary">
                      {inst.workflowVersion.workflow.name} (v{inst.workflowVersion.versionNumber})
                    </span>
                    <Badge className="bg-accent-soft text-accent border-accent/25">
                      {inst.status}
                    </Badge>
                  </div>
                  <div className="space-y-1.5 border-l-2 border-accent/40 pl-3">
                    {inst.stepInstances.map((si) => (
                      <div key={si.id} className="flex justify-between">
                        <span className="text-secondary">{si.step.name}</span>
                        <span className="font-mono text-[10px] text-muted">{si.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-primary">Request Timeline</h2>
            <div className="space-y-2.5">
              {(req.timeline || []).map((t) => (
                <div key={t.id} className="text-xs border-l-2 border-strong pl-3">
                  <div className="font-mono font-medium text-accent">{t.action}</div>
                  <div className="text-muted tabular-nums">{formatDateTime(t.createdAt)}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
