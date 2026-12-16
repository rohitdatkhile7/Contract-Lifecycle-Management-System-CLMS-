import React, { useEffect, useState } from 'react';
import { Network, Plus, Edit3, Trash2 } from 'lucide-react';
import { departmentsApi } from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { Department } from '../../types';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  LoadingSkeleton,
  Modal,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

export function DepartmentsPage() {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await departmentsApi.list(true);
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({ name: d.name, code: d.code, description: d.description || '' });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await departmentsApi.update(editing.id, {
          name: form.name,
          code: form.code.toUpperCase(),
          description: form.description || null,
        });
        dispatch(pushToast({ type: 'success', title: 'Department updated' }));
      } else {
        await departmentsApi.create({
          name: form.name,
          code: form.code.toUpperCase(),
          description: form.description || undefined,
        });
        dispatch(pushToast({ type: 'success', title: 'Department created' }));
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    try {
      await departmentsApi.deactivate(deleteTarget.id);
      dispatch(pushToast({ type: 'success', title: 'Department deactivated' }));
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Departments</h1>
          <p className="text-sm text-slate-500">
            Organize users and contracts across business units.
          </p>
        </div>
        <PermissionGate permission="departments:manage">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New Department
          </Button>
        </PermissionGate>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((d) => (
            <Card key={d.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Network className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{d.name}</h3>
                      <span className="font-mono text-xs text-slate-500">{d.code}</span>
                    </div>
                  </div>
                  <Badge
                    className={
                      d.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }
                  >
                    {d.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="mt-3 text-xs text-slate-600 line-clamp-2">
                  {d.description || 'No description'}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  <strong className="text-slate-900">{d._count?.users ?? 0}</strong> members ·{' '}
                  <strong className="text-slate-900">{d._count?.contracts ?? 0}</strong> contracts
                </span>
                <PermissionGate permission="departments:manage">
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(d)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(d)}>
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                </PermissionGate>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Code * (Uppercase)
            </label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="LEGAL"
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
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeactivate}
        title="Deactivate Department"
        description={`Deactivate "${deleteTarget?.name}"? Existing contracts retain their historical reference.`}
        confirmLabel="Deactivate"
      />
    </div>
  );
}
