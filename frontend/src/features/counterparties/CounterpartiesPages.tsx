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
  Eye,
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
  Drawer,
  EmptyState,
  Modal,
  PageHeader,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { ContractDetailSkeleton, TableSkeleton } from '../../components/skeletons';
import { LoadingOverlay } from '../../components/loaders';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

export function CounterpartiesListPage() {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Counterparty[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const { initialLoading, isRefreshing, error, runLoad } = usePageLoading(true);
  const [q, setQ] = useState('');
  const [type, setType] = useState<CounterpartyType | ''>('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Counterparty | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Counterparty | null>(null);
  const [drawerCp, setDrawerCp] = useState<Counterparty | null>(null);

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
    await runLoad(
      async () => {
        const res = await counterpartiesApi.list({
          page,
          limit: 15,
          ...(q.trim() ? { q: q.trim() } : {}),
          ...(type ? { type } : {}),
        });
        setItems(res.data);
        setMeta(res.meta);
      },
      (err) => getApiErrorMessage(err, 'Failed to load counterparties')
    );
  }, [page, q, type, runLoad]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDrawer = async (id: string) => {
    const full = await counterpartiesApi.getById(id);
    setDrawerCp(full);
  };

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

  const drawerValueTotal = (drawerCp?.contracts || []).reduce(
    (sum, c) => sum + Number(c.contractValue || 0),
    0
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Counterparties"
        subtitle="Centralized vendor, client, and strategic partner records linked across contracts."
        actions={
          <PermissionGate permission="counterparties:create">
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Counterparty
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
            placeholder="Search by name, contact, email, or tax ID..."
            className="w-full rounded-lg border py-1.5 pl-8.5 pr-3 text-sm"
          />
        </div>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as CounterpartyType | '');
            setPage(1);
          }}
          className="rounded-lg border px-3 py-1.5 text-sm"
        >
          <option value="">All Types</option>
          <option value="VENDOR">Vendor</option>
          <option value="CLIENT">Client</option>
          <option value="PARTNER">Partner</option>
          <option value="OTHER">Other</option>
        </select>
      </Card>

      {error && items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="text-sm font-medium text-primary">{error}</div>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadData}>
            Retry
          </Button>
        </Card>
      ) : initialLoading ? (
        <TableSkeleton rows={6} columns={5} showActions />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No counterparties found"
          description="Register vendors, clients, or partners to associate them with agreements."
        />
      ) : (
        <LoadingOverlay loading={isRefreshing}>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-subtle bg-elevated/60 text-[11px] font-medium uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Organization</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Contact</th>
                  <th className="px-4 py-2.5">Tax ID</th>
                  <th className="px-4 py-2.5">Contracts</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {items.map((cp) => (
                  <tr key={cp.id} className="hover:bg-hover/60 transition-colors">
                    <td className="px-4 py-2.5">
                      <Link
                        to={`/counterparties/${cp.id}`}
                        className="font-medium text-primary hover:text-accent transition-colors"
                      >
                        {cp.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-secondary">{cp.type}</td>
                    <td className="px-4 py-2.5 text-xs text-secondary">
                      <div className="text-primary">{cp.contactPerson || '—'}</div>
                      <div className="text-muted">{cp.email}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-secondary tabular-nums">
                      {cp.taxId || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-primary tabular-nums">
                      {cp._count?.contracts ?? 0}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        className={
                          cp.status === 'ACTIVE'
                            ? 'bg-success-soft text-success border-success/25'
                            : 'bg-elevated text-muted'
                        }
                      >
                        {cp.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right space-x-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Quick Details"
                        onClick={() => openDrawer(cp.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <PermissionGate permission="counterparties:update">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(cp)}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                      </PermissionGate>
                      <PermissionGate permission="counterparties:delete">
                        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(cp)}>
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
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
        </LoadingOverlay>
      )}

      <Drawer
        open={Boolean(drawerCp)}
        onClose={() => setDrawerCp(null)}
        title={drawerCp?.name || 'Counterparty'}
        subtitle={`${drawerCp?.type || ''} · ${drawerCp?.status || ''}`}
      >
        {drawerCp && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-subtle bg-elevated/50 p-4">
              <div>
                <div className="text-muted">Associated Contracts</div>
                <div className="mt-1 text-lg font-semibold text-primary tabular-nums">
                  {drawerCp.contracts?.length || 0}
                </div>
              </div>
              <div>
                <div className="text-muted">Combined Portfolio Value</div>
                <div className="mt-1 text-lg font-semibold text-primary tabular-nums">
                  {formatCurrency(drawerValueTotal, 'USD')}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-medium text-primary">Contact Information</div>
              <div className="text-secondary">Person: {drawerCp.contactPerson || '—'}</div>
              <div className="text-secondary">Email: {drawerCp.email || '—'}</div>
              <div className="text-secondary tabular-nums">Phone: {drawerCp.phone || '—'}</div>
              <div className="text-secondary">Address: {drawerCp.address || '—'}</div>
            </div>

            <div className="space-y-2 border-t border-subtle pt-4">
              <div className="flex items-center justify-between">
                <span className="font-medium text-primary">Recent Contracts</span>
                <Link
                  to={`/counterparties/${drawerCp.id}`}
                  className="font-medium text-accent hover:underline"
                >
                  Open Full Profile →
                </Link>
              </div>
              {(drawerCp.contracts || []).slice(0, 5).map((c) => (
                <Link
                  key={c.id}
                  to={`/contracts/${c.id}`}
                  className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/40 p-2.5 hover:border-accent/40 transition-colors"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium text-primary truncate">{c.title}</div>
                    <div className="font-mono text-[11px] text-muted">{c.contractNumber}</div>
                  </div>
                  <Badge className={STATUS_STYLE[c.status].badgeClass}>
                    {STATUS_STYLE[c.status].label}
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Counterparty' : 'Register Counterparty'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-secondary mb-1">
                Organization Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as CounterpartyType })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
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
              <label className="block text-xs font-medium text-secondary mb-1">
                Contact Person
              </label>
              <input
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1">Tax ID</label>
              <input
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1">Website</label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CounterpartyStatus })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="BLOCKED">Blocked</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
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

  if (loading || !cp) return <ContractDetailSkeleton />;

  const totalValue = (cp.contracts || []).reduce((acc, c) => acc + Number(c.contractValue || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/counterparties"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Counterparties
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-primary">
              {cp.name}
            </h1>
            <Badge>{cp.type}</Badge>
            <Badge
              className={
                cp.status === 'ACTIVE'
                  ? 'bg-success-soft text-success border-success/25'
                  : 'bg-elevated text-muted'
              }
            >
              {cp.status}
            </Badge>
          </div>
          <div className="text-xs text-secondary tabular-nums">
            Portfolio Value: <strong className="text-primary">{formatCurrency(totalValue, 'USD')}</strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 space-y-3 text-sm">
          <h2 className="text-sm font-semibold text-primary">Business & Contact Info</h2>
          <div className="space-y-2.5 text-xs">
            <div>
              <span className="text-muted">Contact:</span>{' '}
              <span className="font-medium text-primary">{cp.contactPerson || '—'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-secondary">
              <Mail className="h-3.5 w-3.5 text-muted" /> {cp.email || '—'}
            </div>
            <div className="flex items-center gap-1.5 text-secondary tabular-nums">
              <Phone className="h-3.5 w-3.5 text-muted" /> {cp.phone || '—'}
            </div>
            <div className="flex items-center gap-1.5 text-secondary">
              <Globe className="h-3.5 w-3.5 text-muted" /> {cp.website || '—'}
            </div>
            <div>
              <span className="text-muted">Tax ID:</span>{' '}
              <span className="font-mono text-primary">{cp.taxId || '—'}</span>
            </div>
            <div>
              <span className="text-muted">Address:</span>{' '}
              <span className="text-secondary">{cp.address || '—'}</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2 p-5">
          <h2 className="text-sm font-semibold text-primary mb-3">
            Associated Contracts ({cp.contracts?.length || 0})
          </h2>
          {!cp.contracts || cp.contracts.length === 0 ? (
            <p className="text-xs text-secondary">No contracts linked yet.</p>
          ) : (
            <div className="divide-y divide-subtle">
              {cp.contracts.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/contracts/${c.id}`}
                      className="text-sm font-medium text-primary hover:text-accent transition-colors"
                    >
                      {c.title}
                    </Link>
                    <div className="text-xs text-muted tabular-nums">
                      {c.contractNumber} · {c.contractType.code} · {c.department.name} · Exp:{' '}
                      {formatDate(c.expirationDate)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-medium text-primary tabular-nums">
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
        <h2 className="text-sm font-semibold text-primary mb-3">Relationship History</h2>
        <div className="space-y-2">
          {(cp.relationshipHistory || []).map((h) => (
            <div
              key={h.id}
              className="text-xs text-secondary flex justify-between border-b border-subtle pb-2"
            >
              <span>
                <strong className="font-mono text-accent">{h.action}</strong> by{' '}
                {h.actor ? `${h.actor.firstName} ${h.actor.lastName}` : 'System'}
              </span>
              <span className="text-muted tabular-nums">{formatDateTime(h.createdAt)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
