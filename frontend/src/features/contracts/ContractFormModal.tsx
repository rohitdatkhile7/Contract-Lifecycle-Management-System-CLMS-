import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { Button, Modal } from '../../components/ui/UiPrimitives';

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
  const [error, setError] = useState('');

  const isEdit = Boolean(contract);

  const {
    register,
    handleSubmit,
    reset,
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

  useEffect(() => {
    if (!open) return;
    setError('');
    setInitialFile(null);

    Promise.all([
      contractsApi.listTypes(),
      departmentsApi.list(),
      counterpartiesApi.list({ limit: 100 }),
      contractsApi.listCustomFields(),
      usersApi.list({ limit: 100, isActive: 'true' }).catch(() => ({ data: [] })),
    ]).then(([t, d, cp, cf, u]) => {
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
          await documentsApi.upload(saved.id, fd);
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Contract (${contract?.contractNumber})` : 'New Contract Record'}
      subtitle="Enter agreement metadata, party relationships, and custom attributes."
      maxWidth="max-w-3xl"
    >
      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contract Title *
            </label>
            <input
              {...register('title')}
              placeholder="e.g. CloudScale Enterprise Hosting MSA"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reference # {isEdit ? '(Locked)' : '(Auto if blank)'}
            </label>
            <input
              {...register('contractNumber')}
              disabled={isEdit}
              placeholder="Auto-generated"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
            <select
              {...register('contractTypeId')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
            <select
              {...register('departmentId')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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
              Counterparty *
            </label>
            <select
              {...register('counterpartyId')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {counterparties.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Value</label>
            <input
              type="number"
              step="0.01"
              {...register('contractValue')}
              placeholder="150000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
            <select
              {...register('currency')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="INR">INR</option>
              <option value="CAD">CAD</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
            <select
              {...register('priority')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confidentiality
            </label>
            <select
              {...register('confidentiality')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="PUBLIC">Public</option>
              <option value="INTERNAL">Internal</option>
              <option value="CONFIDENTIAL">Confidential</option>
              <option value="RESTRICTED">Restricted</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Effective Date</label>
            <input
              type="date"
              {...register('effectiveDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Expiration Date
            </label>
            <input
              type="date"
              {...register('expirationDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Signing Date</label>
            <input
              type="date"
              {...register('signingDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Internal Owner</label>
            <select
              {...register('ownerId')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
          <textarea
            rows={2}
            {...register('description')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="Scope summary, commercial obligations, or key notes..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tags (comma separated)
            </label>
            <input
              {...register('tagsText')}
              placeholder="saas, tier-1, soc2"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 pt-5 text-sm font-medium text-slate-700 cursor-pointer">
            <input type="checkbox" {...register('autoRenew')} className="h-4 w-4 rounded" />
            Auto-renewing contract
          </label>
        </div>

        {customFields.length > 0 && (
          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Custom Metadata Fields
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {customFields.map((cf) => (
                <div key={cf.id}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {cf.label}
                  </label>
                  {cf.fieldType === 'SELECT' && Array.isArray(cf.options) ? (
                    <select
                      value={customValues[cf.id] || ''}
                      onChange={(e) =>
                        setCustomValues((prev) => ({ ...prev, [cf.id]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {!isEdit && (
          <div className="border-t border-slate-200 pt-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Agreement Document (Optional: PDF, DOCX, DOC)
            </label>
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setInitialFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? 'Save Changes' : 'Create Contract'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
