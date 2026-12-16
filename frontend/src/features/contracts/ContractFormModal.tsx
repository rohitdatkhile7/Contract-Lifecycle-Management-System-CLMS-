import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ArrowRight, CheckCircle2, FileUp } from 'lucide-react';
import {
  contractsApi,
  counterpartiesApi,
  departmentsApi,
  documentsApi,
  usersApi,
} from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  Contract,
  ContractCustomField,
  ContractType,
  Counterparty,
  Department,
  UserSummary,
} from '../../types';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Button, Modal, Stepper } from '../../components/ui/UiPrimitives';
import { ProgressLoader } from '../../components/loaders';
import { FormSkeleton } from '../../components/skeletons';

const contractFormSchema = z.object({
  title: z.string().min(2, 'Title is required').max(300),
  contractNumber: z.string().max(80).optional(),
  description: z.string().max(5000).optional(),
  contractTypeId: z.string().min(1, 'Contract category is required'),
  departmentId: z.string().min(1, 'Department is required'),
  counterpartyId: z.string().min(1, 'Counterparty is required'),
  ownerId: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  confidentiality: z.enum(['PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED']),
  contractValue: z.string().optional(),
  currency: z.string().length(3),
  effectiveDate: z.string().optional(),
  expirationDate: z.string().optional(),
  signingDate: z.string().optional(),
  autoRenew: z.boolean(),
  tagsText: z.string().optional(),
});

type ContractFormValues = z.infer<typeof contractFormSchema>;

const WIZARD_STEPS = [
  'Contract Info',
  'Counterparty',
  'Financials',
  'Dates & Terms',
  'Documents',
  'Review',
];

const STEP_FIELDS: Record<number, Array<keyof ContractFormValues>> = {
  0: ['title', 'contractTypeId', 'departmentId', 'priority', 'confidentiality'],
  1: ['counterpartyId', 'ownerId'],
  2: ['contractValue', 'currency'],
  3: ['effectiveDate', 'expirationDate', 'signingDate'],
};

export function ContractFormModal({
  open,
  onClose,
  contract,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  contract?: Contract | null;
  onSaved: (saved: Contract) => void;
}) {
  const dispatch = useAppDispatch();
  const { user, organization } = useAppSelector((s) => s.auth);

  const [types, setTypes] = useState<ContractType[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [counterparties, setCounterparties] = useState<Counterparty[]>([]);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [customFields, setCustomFields] = useState<ContractCustomField[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [initialFile, setInitialFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);

  const isEdit = Boolean(contract);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<ContractFormValues>({
    resolver: zodResolver(contractFormSchema),
    defaultValues: {
      priority: 'MEDIUM',
      confidentiality: 'CONFIDENTIAL',
      currency: organization?.defaultCurrency || 'USD',
      autoRenew: false,
    },
  });

  const watched = watch();

  useEffect(() => {
    if (!open) return;
    setError('');
    setInitialFile(null);
    setUploadProgress(0);
    setStep(0);
    setLoadingLookup(true);

    Promise.all([
      contractsApi.listTypes(),
      departmentsApi.list(),
      counterpartiesApi.list({ limit: 100 }),
      contractsApi.listCustomFields(),
      usersApi.list({ limit: 100, isActive: 'true' }).catch(() => ({ data: [] })),
    ]).then(([t, d, cp, cf, u]) => {
      setLoadingLookup(false);
      setTypes(t);
      setDepartments(d);
      setCounterparties(cp.data);
      setCustomFields(cf);
      setOwners(u.data);

      if (contract) {
        reset({
          title: contract.title,
          contractNumber: contract.contractNumber,
          description: contract.description || '',
          contractTypeId: contract.contractType.id,
          departmentId: contract.department.id,
          counterpartyId: contract.counterparty.id,
          ownerId: contract.owner.id,
          priority: contract.priority,
          confidentiality: contract.confidentiality,
          contractValue:
            contract.contractValue !== null && contract.contractValue !== undefined
              ? String(contract.contractValue)
              : '',
          currency: contract.currency || 'USD',
          effectiveDate: contract.effectiveDate ? contract.effectiveDate.slice(0, 10) : '',
          expirationDate: contract.expirationDate ? contract.expirationDate.slice(0, 10) : '',
          signingDate: contract.signingDate ? contract.signingDate.slice(0, 10) : '',
          autoRenew: contract.autoRenew,
          tagsText: Array.isArray(contract.tags) ? contract.tags.join(', ') : '',
        });

        const cfMap: Record<string, string> = {};
        contract.customFieldValues?.forEach((v) => {
          if (v.valueText !== null) cfMap[v.fieldId] = v.valueText;
        });
        setCustomValues(cfMap);
      } else {
        reset({
          title: '',
          contractNumber: '',
          description: '',
          contractTypeId: t[0]?.id || '',
          departmentId: user?.department?.id || d[0]?.id || '',
          counterpartyId: cp.data[0]?.id || '',
          ownerId: user?.id || '',
          priority: 'MEDIUM',
          confidentiality: 'CONFIDENTIAL',
          contractValue: '',
          currency: organization?.defaultCurrency || 'USD',
          effectiveDate: '',
          expirationDate: '',
          signingDate: '',
          autoRenew: false,
          tagsText: '',
        });
        setCustomValues({});
      }
    });
  }, [open, contract, reset, user, organization]);

  const handleNext = async () => {
    const fieldsToValidate = STEP_FIELDS[step];
    if (fieldsToValidate && fieldsToValidate.length > 0) {
      const ok = await trigger(fieldsToValidate);
      if (!ok) return;
    }
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
  };

  const onSubmit = async (values: ContractFormValues) => {
    setError('');
    try {
      const tags = (values.tagsText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const customFieldsPayload = customFields.map((cf) => ({
        fieldId: cf.id,
        valueText: customValues[cf.id] ?? null,
      }));

      const payload: Record<string, any> = {
        title: values.title,
        ...(values.contractNumber?.trim() && !isEdit
          ? { contractNumber: values.contractNumber.trim() }
          : {}),
        description: values.description || undefined,
        contractTypeId: values.contractTypeId,
        departmentId: values.departmentId,
        counterpartyId: values.counterpartyId,
        ...(values.ownerId ? { ownerId: values.ownerId } : {}),
        priority: values.priority,
        confidentiality: values.confidentiality,
        contractValue: values.contractValue ? Number(values.contractValue) : null,
        currency: values.currency.toUpperCase(),
        effectiveDate: values.effectiveDate || null,
        expirationDate: values.expirationDate || null,
        signingDate: values.signingDate || null,
        autoRenew: values.autoRenew,
        tags,
        customFields: customFieldsPayload,
      };

      let saved: Contract;
      if (isEdit && contract) {
        saved = await contractsApi.update(contract.id, payload);
        dispatch(pushToast({ type: 'success', title: 'Contract updated' }));
      } else {
        saved = await contractsApi.create(payload);
        if (initialFile) {
          const fd = new FormData();
          fd.append('file', initialFile);
          fd.append('title', initialFile.name);
          fd.append('category', 'MAIN_AGREEMENT');
          await documentsApi.upload(saved.id, fd, setUploadProgress);
          saved = await contractsApi.getById(saved.id);
        }
        dispatch(pushToast({ type: 'success', title: `Contract ${saved.contractNumber} created` }));
      }

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const selectedType = types.find((t) => t.id === watched.contractTypeId);
  const selectedDept = departments.find((d) => d.id === watched.departmentId);
  const selectedCp = counterparties.find((cp) => cp.id === watched.counterpartyId);
  const selectedOwner = owners.find((o) => o.id === watched.ownerId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Contract (${contract?.contractNumber})` : 'Create Contract Record'}
      subtitle="Guided repository intake covering parties, commercials, dates, and documentation."
      maxWidth="max-w-3xl"
    >
      <div className="mb-5 border-b border-subtle pb-3">
        <Stepper
          steps={WIZARD_STEPS}
          currentStep={step}
          onStepClick={(idx) => {
            if (isEdit || idx <= step) setStep(idx);
          }}
        />
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      {loadingLookup ? (
        <FormSkeleton fields={5} />
      ) : (
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Step 0: Contract Information */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Contract Title *
                </label>
                <input
                  {...register('title')}
                  placeholder="e.g. CloudScale Enterprise Hosting MSA"
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                {errors.title && <p className="mt-1 text-xs text-danger">{errors.title.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Reference # {isEdit ? '(Locked)' : '(Auto if blank)'}
                </label>
                <input
                  {...register('contractNumber')}
                  disabled={isEdit}
                  placeholder="Auto-generated"
                  className="w-full rounded-lg border px-3 py-2 text-sm font-mono disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Category *</label>
                <select
                  {...register('contractTypeId')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {errors.contractTypeId && (
                  <p className="mt-1 text-xs text-danger">{errors.contractTypeId.message}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Department *</label>
                <select
                  {...register('departmentId')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Priority</label>
                <select {...register('priority')} className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Confidentiality Classification
                </label>
                <select
                  {...register('confidentiality')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="INTERNAL">Internal</option>
                  <option value="CONFIDENTIAL">Confidential</option>
                  <option value="RESTRICTED">Restricted</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Executive Scope & Description
              </label>
              <textarea
                rows={3}
                {...register('description')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                placeholder="Scope summary, commercial obligations, or key notes..."
              />
            </div>
          </div>
        )}

        {/* Step 1: Counterparty & Ownership */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Counterparty *
                </label>
                <select
                  {...register('counterpartyId')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  {counterparties.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.name}
                    </option>
                  ))}
                </select>
                {errors.counterpartyId && (
                  <p className="mt-1 text-xs text-danger">{errors.counterpartyId.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Internal Contract Owner
                </label>
                <select
                  {...register('ownerId')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  {owners.length > 0 ? (
                    owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.firstName} {o.lastName}
                      </option>
                    ))
                  ) : (
                    <option value={user?.id}>
                      {user?.firstName} {user?.lastName}
                    </option>
                  )}
                </select>
              </div>
            </div>

            {selectedCp && (
              <div className="rounded-xl border border-subtle bg-elevated/60 p-4 text-xs space-y-2">
                <div className="font-medium text-primary">Selected Counterparty Profile</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-secondary">
                  <div>
                    <span className="text-muted">Type:</span> {selectedCp.type}
                  </div>
                  <div>
                    <span className="text-muted">Contact:</span> {selectedCp.contactPerson || '—'}
                  </div>
                  <div>
                    <span className="text-muted">Email:</span> {selectedCp.email || '—'}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Classification Tags (comma separated)
              </label>
              <input
                {...register('tagsText')}
                placeholder="saas, tier-1, soc2"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {/* Step 2: Financial Details & Custom Metadata */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Total Contract Value
                </label>
                <input
                  type="number"
                  step="0.01"
                  {...register('contractValue')}
                  placeholder="150000"
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Currency</label>
                <select
                  {...register('currency')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="USD">USD — US Dollar</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="GBP">GBP — British Pound</option>
                  <option value="INR">INR — Indian Rupee</option>
                  <option value="CAD">CAD — Canadian Dollar</option>
                </select>
              </div>
            </div>

            {customFields.length > 0 && (
              <div className="border-t border-subtle pt-4">
                <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted mb-3">
                  Organization Custom Metadata
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {customFields.map((cf) => (
                    <div key={cf.id}>
                      <label className="block text-xs font-medium text-secondary mb-1.5">
                        {cf.label}
                      </label>
                      {cf.fieldType === 'SELECT' && Array.isArray(cf.options) ? (
                        <select
                          value={customValues[cf.id] || ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [cf.id]: e.target.value }))
                          }
                          className="w-full rounded-lg border px-3 py-2 text-sm"
                        >
                          <option value="">Select...</option>
                          {cf.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : cf.fieldType === 'BOOLEAN' ? (
                        <select
                          value={customValues[cf.id] || ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [cf.id]: e.target.value }))
                          }
                          className="w-full rounded-lg border px-3 py-2 text-sm"
                        >
                          <option value="">Not specified</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      ) : (
                        <input
                          type={
                            cf.fieldType === 'NUMBER'
                              ? 'number'
                              : cf.fieldType === 'DATE'
                                ? 'date'
                                : 'text'
                          }
                          value={customValues[cf.id] || ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [cf.id]: e.target.value }))
                          }
                          className="w-full rounded-lg border px-3 py-2 text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Contract Dates & Renewal */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Effective Date
                </label>
                <input
                  type="date"
                  {...register('effectiveDate')}
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Expiration Date
                </label>
                <input
                  type="date"
                  {...register('expirationDate')}
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  Signing Date
                </label>
                <input
                  type="date"
                  {...register('signingDate')}
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-subtle bg-elevated/60 p-4 cursor-pointer">
              <input
                type="checkbox"
                {...register('autoRenew')}
                className="mt-0.5 h-4 w-4 rounded accent-[var(--accent-primary)]"
              />
              <div>
                <div className="text-sm font-medium text-primary">Auto-renewing agreement</div>
                <div className="text-xs text-secondary mt-0.5">
                  Enables automated renewal tracking and proactive 90/60/30/7-day expiration reminders.
                </div>
              </div>
            </label>
          </div>
        )}

        {/* Step 4: Documents */}
        {step === 4 && (
          <div className="space-y-4">
            {isEdit ? (
              <div className="rounded-xl border border-subtle bg-elevated/50 p-5 text-xs text-secondary">
                Documents for existing agreements are managed with full version control in the{' '}
                <strong className="text-primary">Documents</strong> tab of the Contract Detail workspace.
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-strong bg-elevated/40 p-6 text-center">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <FileUp className="h-5 w-5" />
                </div>
                <div className="text-sm font-medium text-primary">
                  Upload Initial Agreement Document (Optional)
                </div>
                <p className="mt-1 text-xs text-secondary">
                  Supports PDF (.pdf) or Word (.docx, .doc) up to 25 MB. Stored securely in object storage.
                </p>
                <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-strong bg-surface px-3.5 py-2 text-xs font-medium text-primary hover:bg-hover transition-colors">
                  Select File
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setInitialFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
                {initialFile && (
                  <div className="mt-3 text-xs text-success">
                    Selected: <span className="font-mono">{initialFile.name}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 5: Review & Create */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-subtle bg-elevated/50 p-4 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-primary font-medium">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Contract Summary Ready
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-muted">Title:</span>{' '}
                  <span className="font-medium text-primary">{watched.title || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Category:</span>{' '}
                  <span className="font-medium text-primary">{selectedType?.name || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Department:</span>{' '}
                  <span className="font-medium text-primary">{selectedDept?.name || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Counterparty:</span>{' '}
                  <span className="font-medium text-primary">{selectedCp?.name || '—'}</span>
                </div>
                <div>
                  <span className="text-muted">Internal Owner:</span>{' '}
                  <span className="font-medium text-primary">
                    {selectedOwner
                      ? `${selectedOwner.firstName} ${selectedOwner.lastName}`
                      : `${user?.firstName || ''} ${user?.lastName || ''}`}
                  </span>
                </div>
                <div>
                  <span className="text-muted">Value:</span>{' '}
                  <span className="font-medium text-primary tabular-nums">
                    {watched.contractValue
                      ? formatCurrency(Number(watched.contractValue), watched.currency)
                      : 'Not specified'}
                  </span>
                </div>
                <div>
                  <span className="text-muted">Effective / Expiration:</span>{' '}
                  <span className="font-medium text-primary tabular-nums">
                    {watched.effectiveDate ? formatDate(watched.effectiveDate) : '—'} →{' '}
                    {watched.expirationDate ? formatDate(watched.expirationDate) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-muted">Classification:</span>{' '}
                  <span className="font-medium text-primary">
                    {watched.priority} · {watched.confidentiality}
                  </span>
                </div>
                {!isEdit && (
                  <div className="sm:col-span-2">
                    <span className="text-muted">Initial Document:</span>{' '}
                    <span className="font-mono text-primary">
                      {initialFile ? initialFile.name : 'None attached (can upload or draft later)'}
                    </span>
                  </div>
                )}
              </div>
            </div>
            {isSubmitting && initialFile && (
              <ProgressLoader progress={uploadProgress} label="Uploading initial document..." />
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-subtle pt-4">
          <div>
            {step > 0 && (
              <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            {isEdit && step < WIZARD_STEPS.length - 1 && (
              <Button type="submit" variant="outline" loading={isSubmitting}>
                Save Changes
              </Button>
            )}
            {step < WIZARD_STEPS.length - 1 ? (
              <Button type="button" onClick={handleNext}>
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button type="submit" loading={isSubmitting}>
                {isEdit ? 'Save Changes' : 'Create Contract'}
              </Button>
            )}
          </div>
        </div>
      </form>
      )}
    </Modal>
  );
}
