import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ClipboardList,
  Plus,
  Edit3,
  Eye,
  CheckCircle2,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Trash2,
  CopyPlus,
} from 'lucide-react';
import { formsApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { FormFieldType, RequestForm, RequestFormField } from '../../types';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { Badge, Button, Card, LoadingSkeleton, Modal } from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { DynamicFormRenderer } from '../../components/forms/DynamicFormRenderer';

const FIELD_PALETTE: Array<{ type: FormFieldType; label: string }> = [
  { type: 'SHORT_TEXT', label: 'Short Text' },
  { type: 'LONG_TEXT', label: 'Long Text' },
  { type: 'NUMBER', label: 'Number' },
  { type: 'CURRENCY', label: 'Currency' },
  { type: 'DATE', label: 'Date' },
  { type: 'DROPDOWN', label: 'Dropdown' },
  { type: 'MULTI_SELECT', label: 'Multi-Select' },
  { type: 'CHECKBOX', label: 'Checkbox' },
  { type: 'RADIO', label: 'Radio Options' },
  { type: 'EMAIL', label: 'Email' },
  { type: 'PHONE', label: 'Phone' },
  { type: 'ADDRESS', label: 'Address' },
  { type: 'COUNTERPARTY_SELECTOR', label: 'Counterparty Selector' },
  { type: 'DEPARTMENT_SELECTOR', label: 'Department Selector' },
  { type: 'USER_SELECTOR', label: 'User Selector' },
  { type: 'ATTACHMENT_UPLOAD', label: 'Attachment Upload' },
];

export function FormsListPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [forms, setForms] = useState<RequestForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', code: '', description: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      setForms(await formsApi.list(true));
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
      const created = await formsApi.create({
        ...newForm,
        code: newForm.code.toUpperCase(),
        fields: [
          {
            fieldKey: 'business_purpose',
            label: 'Business Purpose',
            fieldType: 'LONG_TEXT',
            isRequired: true,
            isReadOnly: false,
            validationRules: {},
            options: [],
            displayOrder: 0,
          },
        ],
      });
      dispatch(pushToast({ type: 'success', title: 'Form created' }));
      setCreateOpen(false);
      navigate(`/forms/${created.id}/builder`);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dynamic Request Forms</h1>
          <p className="text-sm text-slate-500">
            Configure intake schemas, conditional visibility rules, and versioned form releases.
          </p>
        </div>
        <PermissionGate permission="forms:manage">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Request Form
          </Button>
        </PermissionGate>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {forms.map((f) => {
          const latest = f.versions[0];
          const published = f.versions.find((v) => v.status === 'PUBLISHED');
          return (
            <Card key={f.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <ClipboardList className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{f.name}</h3>
                      <span className="font-mono text-xs text-slate-400">{f.code}</span>
                    </div>
                  </div>
                  <Badge
                    className={
                      published
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }
                  >
                    {published ? `v${published.versionNumber} Published` : 'Draft Only'}
                  </Badge>
                </div>
                <p className="mt-3 text-xs text-slate-600 line-clamp-2">
                  {f.description || 'No description'}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>{latest?.fields.length || 0} fields · {f.versions.length} version(s)</span>
                <Link
                  to={`/forms/${f.id}/builder`}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Open Builder
                </Link>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Intake Form" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Form Name *</label>
            <input
              required
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
            <input
              required
              value={newForm.code}
              onChange={(e) => setNewForm({ ...newForm, code: e.target.value.toUpperCase() })}
              placeholder="VENDOR_INTAKE_FORM"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={newForm.description}
              onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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

export function FormBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const [form, setForm] = useState<RequestForm | null>(null);
  const [activeVersionId, setActiveVersionId] = useState('');
  const [fields, setFields] = useState<RequestFormField[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewValues, setPreviewValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  const loadForm = async (preferredVersionId?: string) => {
    if (!id) return;
    const data = await formsApi.getById(id);
    setForm(data);
    const target =
      (preferredVersionId ? data.versions.find((v) => v.id === preferredVersionId) : null) ||
      data.versions.find((v) => v.status === 'DRAFT') ||
      data.versions[0];
    if (target) {
      setActiveVersionId(target.id);
      setFields(target.fields);
      setSelectedIdx(target.fields.length > 0 ? 0 : null);
    }
  };

  useEffect(() => {
    loadForm();
  }, [id]);

  const activeVersion = form?.versions.find((v) => v.id === activeVersionId);
  const isDraft = activeVersion?.status === 'DRAFT';

  const addField = (type: FormFieldType, label: string) => {
    if (!isDraft) return;
    const idx = fields.length + 1;
    const next: RequestFormField = {
      fieldKey: `field_${type.toLowerCase()}_${idx}`,
      label: `${label} ${idx}`,
      fieldType: type,
      isRequired: false,
      isReadOnly: false,
      validationRules: {},
      options:
        type === 'DROPDOWN' || type === 'MULTI_SELECT' || type === 'RADIO'
          ? [
              { label: 'Option 1', value: 'Option 1' },
              { label: 'Option 2', value: 'Option 2' },
            ]
          : [],
      displayOrder: fields.length,
    };
    setFields([...fields, next]);
    setSelectedIdx(fields.length);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const copy = [...fields];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setFields(copy.map((f, i) => ({ ...f, displayOrder: i })));
    setSelectedIdx(target);
  };

  const removeField = (idx: number) => {
    const copy = fields.filter((_, i) => i !== idx).map((f, i) => ({ ...f, displayOrder: i }));
    setFields(copy);
    setSelectedIdx(copy.length > 0 ? 0 : null);
  };

  const updateSelected = (patch: Partial<RequestFormField>) => {
    if (selectedIdx === null) return;
    setFields((prev) => prev.map((f, i) => (i === selectedIdx ? { ...f, ...patch } : f)));
  };

  const handleSave = async () => {
    if (!form || !activeVersion) return;
    setSaving(true);
    try {
      await formsApi.updateDraft(form.id, activeVersion.id, {
        fields: fields.map((f, i) => ({ ...f, displayOrder: i })),
        logicRules: [],
      });
      dispatch(pushToast({ type: 'success', title: 'Form draft saved' }));
      await loadForm(activeVersion.id);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!form || !activeVersion) return;
    try {
      await formsApi.updateDraft(form.id, activeVersion.id, { fields, logicRules: [] });
      await formsApi.publish(form.id, activeVersion.id);
      dispatch(pushToast({ type: 'success', title: `Form v${activeVersion.versionNumber} published` }));
      await loadForm(activeVersion.id);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleCloneDraft = async () => {
    if (!form) return;
    const draft = await formsApi.cloneToDraft(form.id, activeVersion?.id);
    dispatch(pushToast({ type: 'success', title: `Draft v${draft.versionNumber} ready` }));
    await loadForm(draft.id);
  };

  if (!form) return <LoadingSkeleton rows={6} />;
  const selectedField = selectedIdx !== null ? fields[selectedIdx] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/forms"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Forms
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900">{form.name}</h1>
            {activeVersion && <Badge>v{activeVersion.versionNumber} · {activeVersion.status}</Badge>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeVersionId}
            onChange={(e) => loadForm(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {form.versions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.versionNumber} ({v.status})
              </option>
            ))}
          </select>

          <Button variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" /> Preview
          </Button>

          {!isDraft ? (
            <PermissionGate permission="forms:manage">
              <Button onClick={handleCloneDraft}>
                <CopyPlus className="h-4 w-4" /> New Draft Version
              </Button>
            </PermissionGate>
          ) : (
            <>
              <PermissionGate permission="forms:manage">
                <Button variant="outline" loading={saving} onClick={handleSave}>
                  Save Draft
                </Button>
              </PermissionGate>
              <PermissionGate permission="forms:publish">
                <Button onClick={handlePublish}>
                  <CheckCircle2 className="h-4 w-4" /> Publish Form
                </Button>
              </PermissionGate>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Field Palette */}
        <Card className="lg:col-span-3 p-4 h-fit">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Field Palette
          </h2>
          <div className="grid grid-cols-1 gap-1.5">
            {FIELD_PALETTE.map((item) => (
              <button
                key={item.type}
                type="button"
                disabled={!isDraft}
                onClick={() => addField(item.type, item.label)}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50 cursor-pointer"
              >
                <span>{item.label}</span>
                <Plus className="h-3.5 w-3.5 text-indigo-600" />
              </button>
            ))}
          </div>
        </Card>

        {/* Form Canvas */}
        <Card className="lg:col-span-5 p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Form Canvas ({fields.length} Fields)
          </h2>
          {fields.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              Click fields from the palette to add them to this intake form.
            </div>
          ) : (
            <div className="space-y-2">
              {fields.map((f, idx) => (
                <div
                  key={`${f.fieldKey}-${idx}`}
                  onClick={() => setSelectedIdx(idx)}
                  className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                    selectedIdx === idx
                      ? 'border-indigo-500 bg-indigo-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {f.label} {f.isRequired && <span className="text-rose-600">*</span>}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {f.fieldKey} · {f.fieldType}
                        {f.visibilityRule ? ' · Conditional' : ''}
                      </div>
                    </div>
                    {isDraft && (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => moveField(idx, -1)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(idx, 1)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeField(idx)}
                          className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Field Properties & Conditional Visibility */}
        <Card className="lg:col-span-4 p-5 h-fit space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Field Properties
          </h2>
          {!selectedField ? (
            <p className="text-xs text-slate-500">Select a field on the canvas to configure it.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Label</label>
                <input
                  disabled={!isDraft}
                  value={selectedField.label}
                  onChange={(e) => updateSelected({ label: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Field Key (snake_case)
                </label>
                <input
                  disabled={!isDraft}
                  value={selectedField.fieldKey}
                  onChange={(e) =>
                    updateSelected({
                      fieldKey: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Placeholder</label>
                <input
                  disabled={!isDraft}
                  value={selectedField.placeholder || ''}
                  onChange={(e) => updateSelected({ placeholder: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div className="flex gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!isDraft}
                    checked={selectedField.isRequired}
                    onChange={(e) => updateSelected({ isRequired: e.target.checked })}
                  />
                  Required
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!isDraft}
                    checked={selectedField.isReadOnly}
                    onChange={(e) => updateSelected({ isReadOnly: e.target.checked })}
                  />
                  Read-only
                </label>
              </div>

              {(selectedField.fieldType === 'DROPDOWN' ||
                selectedField.fieldType === 'MULTI_SELECT' ||
                selectedField.fieldType === 'RADIO') && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Options (comma-separated)
                  </label>
                  <input
                    disabled={!isDraft}
                    value={(selectedField.options || []).map((o) => o.label).join(', ')}
                    onChange={(e) =>
                      updateSelected({
                        options: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((v) => ({ label: v, value: v })),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Variable Mapping (e.g. contract.payment_terms)
                </label>
                <input
                  disabled={!isDraft}
                  value={selectedField.variableMapping || ''}
                  onChange={(e) => updateSelected({ variableMapping: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>

              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-slate-700">Visibility Condition (IF)</span>
                  {selectedField.visibilityRule && isDraft && (
                    <button
                      type="button"
                      onClick={() => updateSelected({ visibilityRule: null })}
                      className="text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    disabled={!isDraft}
                    placeholder="field_key"
                    value={selectedField.visibilityRule?.field || ''}
                    onChange={(e) =>
                      updateSelected({
                        visibilityRule: e.target.value
                          ? {
                              field: e.target.value,
                              operator: selectedField.visibilityRule?.operator || 'eq',
                              value: selectedField.visibilityRule?.value ?? '',
                            }
                          : null,
                      })
                    }
                    className="rounded border border-slate-300 px-2 py-1 font-mono"
                  />
                  <select
                    disabled={!isDraft}
                    value={selectedField.visibilityRule?.operator || 'eq'}
                    onChange={(e) =>
                      updateSelected({
                        visibilityRule: {
                          field: selectedField.visibilityRule?.field || '',
                          operator: e.target.value,
                          value: selectedField.visibilityRule?.value ?? '',
                        },
                      })
                    }
                    className="rounded border border-slate-300 bg-white px-1.5 py-1"
                  >
                    <option value="eq">=</option>
                    <option value="neq">!=</option>
                    <option value="gt">&gt;</option>
                    <option value="lt">&lt;</option>
                    <option value="contains">contains</option>
                  </select>
                  <input
                    disabled={!isDraft}
                    placeholder="value"
                    value={selectedField.visibilityRule?.value ?? ''}
                    onChange={(e) =>
                      updateSelected({
                        visibilityRule: {
                          field: selectedField.visibilityRule?.field || '',
                          operator: selectedField.visibilityRule?.operator || 'eq',
                          value: e.target.value,
                        },
                      })
                    }
                    className="rounded border border-slate-300 px-2 py-1"
                  />
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title={`Form Preview — ${form.name}`}>
        <DynamicFormRenderer fields={fields} values={previewValues} onChange={setPreviewValues} />
      </Modal>
    </div>
  );
}
