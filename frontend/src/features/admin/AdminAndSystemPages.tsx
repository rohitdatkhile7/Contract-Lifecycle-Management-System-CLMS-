import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ShieldCheck,
  Settings,
  Plus,
  Sparkles,
  Play,
} from 'lucide-react';
import {
  auditApi,
  contractsApi,
  notificationsApi,
  organizationsApi,
} from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  AuditLogEntry,
  ContractCustomField,
  ContractType,
  CustomFieldType,
  NotificationItem,
  Organization,
  PaginationMeta,
} from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setOrganization } from '../../store/slices/authSlice';
import {
  markAllReadLocal,
  markReadLocal,
  setNotifications,
} from '../../store/slices/notificationSlice';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  LoadingSkeleton,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

export function NotificationsPage() {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [prefs, setPrefs] = useState<Record<string, boolean> | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [nRes, pRes] = await Promise.all([
        notificationsApi.list({ page, limit: 20 }),
        notificationsApi.getPreferences(),
      ]);
      setItems(nRes.data);
      setMeta(nRes.meta);
      setPrefs(pRes);
      dispatch(setNotifications({ items: nRes.data.slice(0, 8), unreadCount: nRes.unreadCount }));
    } finally {
      setLoading(false);
    }
  }, [page, dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkRead = async (id: string) => {
    await notificationsApi.markAsRead(id);
    dispatch(markReadLocal(id));
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAll = async () => {
    await notificationsApi.markAllAsRead();
    dispatch(markAllReadLocal());
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handlePrefToggle = async (key: string) => {
    if (!prefs) return;
    const updated = await notificationsApi.updatePreferences({ [key]: !prefs[key] });
    setPrefs(updated);
    dispatch(pushToast({ type: 'success', title: 'Preferences saved' }));
  };

  const handleRunSweep = async () => {
    try {
      const res = await notificationsApi.runExpirationCheck();
      dispatch(
        pushToast({
          type: 'success',
          title: 'Expiration reminder check completed',
          description: `${res.notificationsCreated} new reminder(s) generated.`,
        })
      );
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Notifications & Reminders</h1>
          <p className="text-sm text-slate-500">
            Contract lifecycle alerts and scheduled expiration reminders.
          </p>
        </div>
        <div className="flex gap-2">
          <PermissionGate permission="organizations:update">
            <Button variant="outline" onClick={handleRunSweep}>
              <Play className="h-3.5 w-3.5" /> Run Expiration Sweep
            </Button>
          </PermissionGate>
          <Button variant="outline" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 overflow-hidden">
          {loading ? (
            <LoadingSkeleton rows={6} />
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <Bell className="h-8 w-8 mx-auto text-slate-300 mb-2" />
              No notifications recorded yet.
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {items.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 flex items-start justify-between gap-4 ${
                      !n.isRead ? 'bg-indigo-50/40' : ''
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                        <Badge className="bg-slate-100 text-slate-600">{n.type}</Badge>
                      </div>
                      <p className="text-xs text-slate-600">{n.message}</p>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400">
                        <span>{formatDateTime(n.createdAt)}</span>
                        {n.contract && (
                          <Link
                            to={`/contracts/${n.contract.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            Open {n.contract.contractNumber} →
                          </Link>
                        )}
                      </div>
                    </div>
                    {!n.isRead && (
                      <Button size="sm" variant="ghost" onClick={() => handleMarkRead(n.id)}>
                        Mark Read
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <PaginationBar meta={meta} onPageChange={setPage} />
            </>
          )}
        </Card>

        <Card className="p-5 h-fit space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Notification Preferences</h2>
          {prefs && (
            <div className="space-y-3 text-xs">
              {[
                { key: 'inAppEnabled', label: 'Enable in-app notifications' },
                { key: 'onContractCreated', label: 'Contract creation alerts' },
                { key: 'onStatusChanged', label: 'Contract status changes' },
                { key: 'onContractAssigned', label: 'Contract owner assignments' },
                { key: 'onExpirationReminder', label: 'Upcoming expiration reminders' },
              ].map((p) => (
                <label key={p.key} className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-700">{p.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[p.key])}
                    onChange={() => handlePrefToggle(p.key)}
                  />
                </label>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const [items, setItems] = useState<AuditLogEntry[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await auditApi.list({
        page,
        limit: 25,
        ...(action.trim() ? { action: action.trim() } : {}),
        ...(entityType ? { entityType } : {}),
      });
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, action, entityType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600" /> Enterprise Audit Trail
        </h1>
        <p className="text-sm text-slate-500">
          Immutable chronological log of authentication, contract, document, and permission events.
        </p>
      </div>

      <Card className="p-4 flex flex-wrap gap-3">
        <input
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by action (e.g. CONTRACT_CREATED, USER_LOGIN)..."
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Entities</option>
          <option value="Contract">Contract</option>
          <option value="ContractDocument">ContractDocument</option>
          <option value="Counterparty">Counterparty</option>
          <option value="User">User</option>
          <option value="Role">Role</option>
          <option value="Department">Department</option>
          <option value="Organization">Organization</option>
        </select>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={7} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details / Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-900">
                      {log.actor ? `${log.actor.firstName} ${log.actor.lastName}` : 'System'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {log.entityType}
                      {log.entityId && (
                        <span className="ml-1 font-mono text-[10px] text-slate-400">
                          {log.entityId.slice(0, 8)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-md truncate">
                      {JSON.stringify(log.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </Card>
      )}
    </div>
  );
}

export function OrganizationSettingsPage() {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((s) => s.auth.user);
  const canUpdate = (currentUser?.permissions || []).includes('organizations:update');

  const [org, setOrg] = useState<Organization | null>(null);
  const [types, setTypes] = useState<ContractType[]>([]);
  const [customFields, setCustomFields] = useState<ContractCustomField[]>([]);
  const [intervalsText, setIntervalsText] = useState('90, 60, 30, 7');
  const [prefix, setPrefix] = useState('CNT');
  const [newField, setNewField] = useState({
    fieldKey: '',
    label: '',
    fieldType: 'TEXT' as CustomFieldType,
  });
  const [newType, setNewType] = useState({ name: '', code: '' });

  useEffect(() => {
    Promise.all([
      organizationsApi.getCurrent(),
      contractsApi.listTypes(true),
      contractsApi.listCustomFields(true),
    ]).then(([o, t, cf]) => {
      setOrg(o);
      setTypes(t);
      setCustomFields(cf);
      if (o.settings) {
        setPrefix(o.settings.contractNumberPrefix);
        setIntervalsText((o.settings.reminderIntervals || [90, 60, 30, 7]).join(', '));
      }
    });
  }, []);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    try {
      const updated = await organizationsApi.updateCurrent({
        name: org.name,
        legalName: org.legalName,
        industry: org.industry,
        website: org.website || '',
        taxId: org.taxId,
        address: org.address,
        defaultCurrency: org.defaultCurrency,
        timezone: org.timezone,
      });
      dispatch(setOrganization(updated));
      dispatch(pushToast({ type: 'success', title: 'Organization profile saved' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const intervals = intervalsText
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      await organizationsApi.updateSettings({
        contractNumberPrefix: prefix.toUpperCase(),
        reminderIntervals: intervals,
      });
      dispatch(pushToast({ type: 'success', title: 'Repository & reminder settings saved' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await contractsApi.createCustomField(newField);
      setCustomFields((prev) => [...prev, created]);
      setNewField({ fieldKey: '', label: '', fieldType: 'TEXT' });
      dispatch(pushToast({ type: 'success', title: 'Custom metadata field added' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await contractsApi.createType({
        name: newType.name,
        code: newType.code.toUpperCase(),
      });
      setTypes((prev) => [...prev, created]);
      setNewType({ name: '', code: '' });
      dispatch(pushToast({ type: 'success', title: 'Contract type added' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  if (!org) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="h-5 w-5 text-indigo-600" /> Organization Settings
        </h1>
        <p className="text-sm text-slate-500">
          Tenant profile, reminder intervals, contract numbering, and custom metadata schema.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Organization Profile</h2>
          <form onSubmit={handleSaveOrg} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
              <input
                disabled={!canUpdate}
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Legal Name</label>
                <input
                  disabled={!canUpdate}
                  value={org.legalName || ''}
                  onChange={(e) => setOrg({ ...org, legalName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
                <input
                  disabled={!canUpdate}
                  value={org.defaultCurrency}
                  onChange={(e) => setOrg({ ...org, defaultCurrency: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                <input
                  disabled={!canUpdate}
                  value={org.industry || ''}
                  onChange={(e) => setOrg({ ...org, industry: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tax ID</label>
                <input
                  disabled={!canUpdate}
                  value={org.taxId || ''}
                  onChange={(e) => setOrg({ ...org, taxId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>
            {canUpdate && <Button type="submit">Save Organization Profile</Button>}
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Repository & Expiration Reminder Policy
          </h2>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contract Reference Prefix
              </label>
              <input
                disabled={!canUpdate}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expiration Reminder Intervals (Days before expiration, comma-separated)
              </label>
              <input
                disabled={!canUpdate}
                value={intervalsText}
                onChange={(e) => setIntervalsText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            {canUpdate && <Button type="submit">Save Policy</Button>}
          </form>
        </Card>
      </div>

      {/* Custom Fields & Contract Types */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Custom Contract Metadata Fields</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {customFields.map((cf) => (
              <div key={cf.id} className="py-2 flex justify-between">
                <div>
                  <span className="font-semibold text-slate-900">{cf.label}</span>{' '}
                  <span className="font-mono text-slate-400">({cf.fieldKey})</span>
                </div>
                <Badge>{cf.fieldType}</Badge>
              </div>
            ))}
          </div>
          <PermissionGate permission="contracts:configure">
            <form onSubmit={handleAddField} className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              <input
                required
                placeholder="key_name"
                value={newField.fieldKey}
                onChange={(e) => setNewField({ ...newField, fieldKey: e.target.value })}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                required
                placeholder="Display Label"
                value={newField.label}
                onChange={(e) => setNewField({ ...newField, label: e.target.value })}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1">
                <select
                  value={newField.fieldType}
                  onChange={(e) =>
                    setNewField({ ...newField, fieldType: e.target.value as CustomFieldType })
                  }
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="TEXT">TEXT</option>
                  <option value="NUMBER">NUMBER</option>
                  <option value="DATE">DATE</option>
                  <option value="BOOLEAN">BOOL</option>
                </select>
                <Button size="sm" type="submit">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </PermissionGate>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Contract Categories</h2>
          <div className="flex flex-wrap gap-1.5">
            {types.map((t) => (
              <Badge key={t.id} className="bg-slate-100 text-slate-700 border-slate-200">
                {t.code} · {t.name}
              </Badge>
            ))}
          </div>
          <PermissionGate permission="contracts:configure">
            <form onSubmit={handleAddType} className="flex gap-2 pt-2 border-t border-slate-100">
              <input
                required
                placeholder="Category Name"
                value={newType.name}
                onChange={(e) => setNewType({ ...newType, name: e.target.value })}
                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                required
                placeholder="CODE"
                value={newType.code}
                onChange={(e) => setNewType({ ...newType, code: e.target.value.toUpperCase() })}
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
              />
              <Button size="sm" type="submit">
                Add
              </Button>
            </form>
          </PermissionGate>
        </Card>
      </div>
    </div>
  );
}

export function FutureModulePage({
  title,
  phase,
  description,
  capabilities,
}: {
  title: string;
  phase: string;
  description: string;
  capabilities: string[];
}) {
  return (
    <Card className="p-10 text-center max-w-2xl mx-auto mt-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 mb-4">
        <Sparkles className="h-6 w-6" />
      </div>
      <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 mb-3">{phase}</Badge>
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      <div className="mt-6 text-left rounded-xl bg-slate-50 border border-slate-200 p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Planned Capabilities (Architectural Foundation Ready)
        </div>
        <ul className="space-y-1.5 text-xs text-slate-700 list-disc list-inside">
          {capabilities.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
