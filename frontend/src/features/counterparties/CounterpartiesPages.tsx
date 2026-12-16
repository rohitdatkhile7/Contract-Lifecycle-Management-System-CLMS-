import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Building2,
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowLeft,
  Mail,
  Phone,
  Globe,
} from 'lucide-react';
import { counterpartiesApi } from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  Counterparty,
  CounterpartyStatus,
  CounterpartyType,
  PaginationMeta,
} from '../../types';
import { STATUS_STYLE, formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  Modal,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

export function CounterpartiesListPage() {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Counterparty[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [type, setType] = useState<CounterpartyType | ''>('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Counterparty | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Counterparty | null>(null);

  const [form, setForm] = useState({
    name: '',
    type: 'VENDOR' as CounterpartyType,
    status: 'ACTIVE' as CounterpartyStatus,
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    taxId: '',
    website: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await counterpartiesApi.list({
        page,
        limit: 15,
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(type ? { type } : {}),
      });
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, q, type]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      type: 'VENDOR',
      status: 'ACTIVE',
      contactPerson: '',
      email: '',
      phone: '',
      address: '',
      taxId: '',
      website: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (cp: Counterparty) => {
    setEditing(cp);
    setForm({
      name: cp.name,
      type: cp.type,
      status: cp.status,
      contactPerson: cp.contactPerson || '',
      email: cp.email || '',
      phone: cp.phone || '',
      address: cp.address || '',
      taxId: cp.taxId || '',
      website: cp.website || '',
      notes: cp.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await counterpartiesApi.update(editing.id, form);
        dispatch(pushToast({ type: 'success', title: 'Counterparty updated' }));
      } else {
        await counterpartiesApi.create(form);
        dispatch(pushToast({ type: 'success', title: 'Counterparty registered' }));
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await counterpartiesApi.remove(deleteTarget.id);
      dispatch(pushToast({ type: 'success', title: 'Counterparty removed' }));
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Counterparty Directory
          </h1>
          <p className="text-sm text-slate-500">
            Centralized vendor, client, and strategic partner records linked across contracts.
          </p>
        </div>
        <PermissionGate permission="counterparties:create">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Counterparty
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
            placeholder="Search by name, contact, email, or tax ID..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as CounterpartyType | '');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="VENDOR">Vendor</option>
          <option value="CLIENT">Client</option>
          <option value="PARTNER">Partner</option>
          <option value="OTHER">Other</option>
        </select>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No counterparties found"
          description="Register vendors, clients, or partners to associate them with agreements."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Tax ID</th>
                  <th className="px-4 py-3">Contracts</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((cp) => (
                  <tr key={cp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/counterparties/${cp.id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {cp.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{cp.type}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{cp.contactPerson || '—'}</div>
                      <div className="text-slate-400">{cp.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {cp.taxId || '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {cp._count?.contracts ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        className={
                          cp.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }
                      >
                        {cp.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <PermissionGate permission="counterparties:update">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(cp)}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                      </PermissionGate>
                      <PermissionGate permission="counterparties:delete">
                        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(cp)}>
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </PermissionGate>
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
        title={editing ? 'Edit Counterparty' : 'Register Counterparty'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Organization Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as CounterpartyType })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="VENDOR">Vendor</option>
                <option value="CLIENT">Client</option>
                <option value="PARTNER">Partner</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Person
              </label>
              <input
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tax ID</label>
              <input
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CounterpartyStatus })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="BLOCKED">Blocked</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Register'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Counterparty"
        description={`Remove "${deleteTarget?.name}" from the directory? Counterparties with active contracts cannot be removed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}

export function CounterpartyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [cp, setCp] = useState<Counterparty | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    counterpartiesApi
      .getById(id)
      .then(setCp)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading || !cp) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/counterparties"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Counterparties
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">{cp.name}</h1>
          <Badge>{cp.type}</Badge>
          <Badge
            className={
              cp.status === 'ACTIVE'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600'
            }
          >
            {cp.status}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-3 text-sm">
          <h2 className="text-sm font-semibold text-slate-900">Business & Contact Info</h2>
          <div className="space-y-2 text-xs">
            <div>
              <span className="text-slate-500">Contact:</span>{' '}
              <span className="font-medium text-slate-900">{cp.contactPerson || '—'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-slate-400" /> {cp.email || '—'}
            </div>
            <div className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-slate-400" /> {cp.phone || '—'}
            </div>
            <div className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-slate-400" /> {cp.website || '—'}
            </div>
            <div>
              <span className="text-slate-500">Tax ID:</span>{' '}
              <span className="font-mono text-slate-900">{cp.taxId || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500">Address:</span>{' '}
              <span className="text-slate-700">{cp.address || '—'}</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Associated Contracts ({cp.contracts?.length || 0})
          </h2>
          {!cp.contracts || cp.contracts.length === 0 ? (
            <p className="text-xs text-slate-500">No contracts linked yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {cp.contracts.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <Link
                      to={`/contracts/${c.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {c.title}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {c.contractNumber} · {c.contractType.code} · {c.department.name} · Exp:{' '}
                      {formatDate(c.expirationDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-slate-900">
                      {formatCurrency(c.contractValue, c.currency)}
                    </div>
                    <Badge className={STATUS_STYLE[c.status].badgeClass}>
                      {STATUS_STYLE[c.status].label}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Relationship History</h2>
        <div className="space-y-2">
          {(cp.relationshipHistory || []).map((h) => (
            <div key={h.id} className="text-xs text-slate-600 flex justify-between border-b border-slate-100 pb-2">
              <span>
                <strong className="font-mono text-indigo-700">{h.action}</strong> by{' '}
                {h.actor ? `${h.actor.firstName} ${h.actor.lastName}` : 'System'}
              </span>
              <span className="text-slate-400">{formatDateTime(h.createdAt)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
