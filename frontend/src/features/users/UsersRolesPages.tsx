import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Shield,
  Plus,
  Edit3,
  UserCheck,
  UserX,
  Activity,
  Search,
  Check,
} from 'lucide-react';
import { departmentsApi, rolesApi, usersApi } from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  AuditLogEntry,
  Department,
  PaginationMeta,
  Permission,
  Role,
  UserSummary,
} from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { hasPermission } from '../../utils/permissions';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  LoadingSkeleton,
  Modal,
  PaginationBar,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

export function UsersAndRolesPage() {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((s) => s.auth.user);
  const canViewRoles = hasPermission(currentUser?.permissions, 'roles:read');
  const canManageRoles = hasPermission(currentUser?.permissions, 'roles:manage');

  const [tab, setTab] = useState<'users' | 'roles'>('users');

  // Users state
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);

  // User Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [userForm, setUserForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    password: '',
    jobTitle: '',
    departmentId: '',
    roleIds: [] as string[],
  });

  // Activity Modal
  const [activityUser, setActivityUser] = useState<UserSummary | null>(null);
  const [userActivity, setUserActivity] = useState<AuditLogEntry[]>([]);

  // Role Modal / Matrix
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({
    name: '',
    description: '',
    permissionIds: [] as string[],
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await usersApi.list({
        page,
        limit: 15,
        ...(q.trim() ? { q: q.trim() } : {}),
      });
      setUsers(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, q]);

  const loadMeta = useCallback(async () => {
    const [depts, rolesRes, permsRes] = await Promise.all([
      departmentsApi.list(),
      canViewRoles ? rolesApi.listRoles() : Promise.resolve([]),
      canViewRoles ? rolesApi.listPermissions() : Promise.resolve([]),
    ]);
    setDepartments(depts);
    setRoles(rolesRes);
    setPermissions(permsRes);
    if (rolesRes.length > 0 && !selectedRole) {
      setSelectedRole(rolesRes[0]);
    }
  }, [canViewRoles, selectedRole]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      email: '',
      firstName: '',
      lastName: '',
      password: '',
      jobTitle: '',
      departmentId: departments[0]?.id || '',
      roleIds: roles[0]?.id ? [roles[0].id] : [],
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: UserSummary) => {
    setEditingUser(u);
    setUserForm({
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      password: '',
      jobTitle: u.jobTitle || '',
      departmentId: u.department?.id || '',
      roleIds: u.roles.map((r) => r.id),
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        await usersApi.update(editingUser.id, {
          firstName: userForm.firstName,
          lastName: userForm.lastName,
          jobTitle: userForm.jobTitle || null,
          departmentId: userForm.departmentId || null,
          roleIds: userForm.roleIds,
        });
        dispatch(pushToast({ type: 'success', title: 'User updated' }));
      } else {
        await usersApi.create({
          email: userForm.email,
          firstName: userForm.firstName,
          lastName: userForm.lastName,
          password: userForm.password,
          jobTitle: userForm.jobTitle || undefined,
          departmentId: userForm.departmentId || null,
          roleIds: userForm.roleIds,
        });
        dispatch(pushToast({ type: 'success', title: 'User created and assigned' }));
      }
      setUserModalOpen(false);
      loadUsers();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleToggleActive = async (u: UserSummary) => {
    try {
      await usersApi.updateStatus(u.id, !u.isActive);
      dispatch(
        pushToast({
          type: 'success',
          title: u.isActive ? 'User deactivated' : 'User activated',
        })
      );
      loadUsers();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const openActivity = async (u: UserSummary) => {
    setActivityUser(u);
    const res = await usersApi.activity(u.id);
    setUserActivity(res.data);
  };

  const toggleRolePermission = async (role: Role, permId: string) => {
    if (!canManageRoles) return;
    const currentIds = role.permissions.map((p) => p.id);
    const nextIds = currentIds.includes(permId)
      ? currentIds.filter((id) => id !== permId)
      : [...currentIds, permId];
    try {
      const updated = await rolesApi.updateRole(role.id, { permissionIds: nextIds });
      setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedRole(updated);
      dispatch(pushToast({ type: 'success', title: `Updated permissions for ${role.name}` }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await rolesApi.createRole(newRoleForm);
      dispatch(pushToast({ type: 'success', title: 'Custom role created' }));
      setRoleModalOpen(false);
      setNewRoleForm({ name: '', description: '', permissionIds: [] });
      await loadMeta();
      setSelectedRole(created);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const permsByModule = permissions.reduce<Record<string, Permission[]>>((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Users & Access Control
          </h1>
          <p className="text-sm text-slate-500">
            Manage organization members, departments, and configurable RBAC permissions.
          </p>
        </div>

        <div className="flex gap-2">
          {tab === 'users' && (
            <PermissionGate permission="users:manage">
              <Button onClick={openCreateUser}>
                <Plus className="h-4 w-4" /> Invite / Create User
              </Button>
            </PermissionGate>
          )}
          {tab === 'roles' && canManageRoles && (
            <Button onClick={() => setRoleModalOpen(true)}>
              <Plus className="h-4 w-4" /> Create Custom Role
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        <button
          onClick={() => setTab('users')}
          className={`pb-3 border-b-2 inline-flex items-center gap-2 cursor-pointer ${
            tab === 'users'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="h-4 w-4" /> Users Directory
        </button>
        {canViewRoles && (
          <button
            onClick={() => setTab('roles')}
            className={`pb-3 border-b-2 inline-flex items-center gap-2 cursor-pointer ${
              tab === 'roles'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Shield className="h-4 w-4" /> Roles & Permissions Matrix
          </button>
        )}
      </div>

      {tab === 'users' && (
        <>
          <Card className="p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search users by name, email, or title..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>
          </Card>

          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Roles</th>
                      <th className="px-4 py-3">Last Login</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {u.firstName} {u.lastName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {u.email} {u.jobTitle ? `· ${u.jobTitle}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {u.department?.name || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {u.roles.map((r) => (
                              <Badge
                                key={r.id}
                                className="bg-indigo-50 text-indigo-700 border-indigo-200"
                              >
                                {r.name}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDateTime(u.lastLoginAt)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              u.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }
                          >
                            {u.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right space-x-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Activity History"
                            onClick={() => openActivity(u)}
                          >
                            <Activity className="h-3.5 w-3.5" />
                          </Button>
                          <PermissionGate permission="users:manage">
                            <Button size="sm" variant="ghost" onClick={() => openEditUser(u)}>
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            {u.id !== currentUser?.id && (
                              <Button
                                size="sm"
                                variant="ghost"
                                title={u.isActive ? 'Deactivate' : 'Activate'}
                                onClick={() => handleToggleActive(u)}
                              >
                                {u.isActive ? (
                                  <UserX className="h-3.5 w-3.5 text-rose-600" />
                                ) : (
                                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                                )}
                              </Button>
                            )}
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
        </>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-4 space-y-2 h-fit">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-2">
              Organization Roles
            </h2>
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedRole(r)}
                className={`w-full text-left rounded-lg px-3 py-2.5 transition-colors cursor-pointer ${
                  selectedRole?.id === r.id
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{r.name}</span>
                  <span className="text-xs text-slate-400">{r.userCount} users</span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{r.description}</p>
              </button>
            ))}
          </Card>

          <Card className="lg:col-span-2 p-6">
            {selectedRole ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{selectedRole.name}</h2>
                    <p className="text-xs text-slate-500">{selectedRole.description}</p>
                  </div>
                  <Badge>{selectedRole.permissions.length} permissions</Badge>
                </div>

                <div className="space-y-4">
                  {Object.entries(permsByModule).map(([mod, perms]) => (
                    <div key={mod}>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        {mod}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {perms.map((p) => {
                          const enabled = selectedRole.permissions.some((rp) => rp.id === p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={!canManageRoles}
                              onClick={() => toggleRolePermission(selectedRole, p.id)}
                              className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors ${
                                enabled
                                  ? 'border-indigo-200 bg-indigo-50/50'
                                  : 'border-slate-200 bg-white'
                              } ${canManageRoles ? 'cursor-pointer hover:border-indigo-300' : 'opacity-80'}`}
                            >
                              <div
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  enabled
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {enabled && <Check className="h-3 w-3" />}
                              </div>
                              <div>
                                <div className="font-mono text-xs font-semibold text-slate-900">
                                  {p.code}
                                </div>
                                <div className="text-[11px] text-slate-500">{p.description}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a role to view permissions.</p>
            )}
          </Card>
        </div>
      )}

      {/* User Create/Edit Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `Edit User — ${editingUser.email}` : 'Create Organization User'}
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {!editingUser && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  required
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  placeholder="Min 8 chars, 1 upper, 1 number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                First Name *
              </label>
              <input
                required
                value={userForm.firstName}
                onChange={(e) => setUserForm({ ...userForm, firstName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                required
                value={userForm.lastName}
                onChange={(e) => setUserForm({ ...userForm, lastName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
              <input
                value={userForm.jobTitle}
                onChange={(e) => setUserForm({ ...userForm, jobTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={userForm.departmentId}
                onChange={(e) => setUserForm({ ...userForm, departmentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Assigned Roles *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {roles.map((r) => {
                const checked = userForm.roleIds.includes(r.id);
                return (
                  <label
                    key={r.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setUserForm((prev) => ({
                          ...prev,
                          roleIds: checked
                            ? prev.roleIds.filter((id) => id !== r.id)
                            : [...prev.roleIds, r.id],
                        }));
                      }}
                    />
                    {r.name}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => setUserModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingUser ? 'Save Changes' : 'Create User'}</Button>
          </div>
        </form>
      </Modal>

      {/* User Activity Modal */}
      <Modal
        open={Boolean(activityUser)}
        onClose={() => setActivityUser(null)}
        title={`User Activity — ${activityUser?.firstName} ${activityUser?.lastName}`}
      >
        <div className="space-y-3">
          {userActivity.length === 0 ? (
            <p className="text-xs text-slate-500">No recorded activity for this user.</p>
          ) : (
            userActivity.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-indigo-700">{a.action}</span>{' '}
                  <span className="text-slate-500">({a.entityType})</span>
                </div>
                <span className="text-slate-400">{formatDateTime(a.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Create Custom Role Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Create Custom Role"
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role Name *</label>
            <input
              required
              value={newRoleForm.name}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
              placeholder="e.g. Regional Procurement Lead"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              value={newRoleForm.description}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Initial Permissions *
            </label>
            <div className="max-h-56 overflow-y-auto grid grid-cols-2 gap-1.5 border border-slate-200 rounded-lg p-3">
              {permissions.map((p) => {
                const checked = newRoleForm.permissionIds.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setNewRoleForm((prev) => ({
                          ...prev,
                          permissionIds: checked
                            ? prev.permissionIds.filter((id) => id !== p.id)
                            : [...prev.permissionIds, p.id],
                        }))
                      }
                    />
                    <span className="font-mono text-[11px]">{p.code}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRoleModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Role</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function UserProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [profile, setProfile] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    jobTitle: user?.jobTitle || '',
    phone: user?.phone || '',
  });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await usersApi.updateOwnProfile(profile);
      dispatch(pushToast({ type: 'success', title: 'Profile updated' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handlePwdSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await usersApi.changeOwnPassword(pwd);
      setPwd({ currentPassword: '', newPassword: '' });
      dispatch(pushToast({ type: 'success', title: 'Password updated' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Account & Profile Settings</h1>
        <p className="text-sm text-slate-500">{user?.email}</p>
      </div>

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Personal Information</h2>
        <form onSubmit={handleProfileSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">First Name</label>
              <input
                required
                value={profile.firstName}
                onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name</label>
              <input
                required
                value={profile.lastName}
                onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
              <input
                value={profile.jobTitle}
                onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <Button type="submit">Save Profile</Button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Change Password</h2>
        <form onSubmit={handlePwdSave} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              value={pwd.newPassword}
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit">Update Password</Button>
        </form>
      </Card>
    </div>
  );
}
