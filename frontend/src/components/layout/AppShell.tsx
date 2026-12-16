import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FolderArchive,
  Building2,
  Network,
  Users,
  Bell,
  ShieldCheck,
  Settings,
  BarChart3,
  FilePlus2,
  Search,
  LogOut,
  User as UserIcon,
  ChevronDown,
  Menu,
  CheckCheck,
  Building,
  CheckSquare,
  FileCode2,
  BookOpen,
  ClipboardList,
  GitBranch,
  Settings2,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { clearAuth } from '../../store/slices/authSlice';
import {
  markAllReadLocal,
  markReadLocal,
  setNotifications,
} from '../../store/slices/notificationSlice';
import { toggleSidebar } from '../../store/slices/uiSlice';
import { authApi } from '../../api/auth.api';
import { notificationsApi } from '../../api/domain.api';
import { hasPermission } from '../../utils/permissions';
import { formatDateTime } from '../../utils/formatters';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  badge?: string;
}

export function AppShell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, organization } = useAppSelector((s) => s.auth);
  const { sidebarCollapsed } = useAppSelector((s) => s.ui);
  const { items: notifications, unreadCount } = useAppSelector((s) => s.notifications);

  const [searchTerm, setSearchTerm] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const perms = user?.permissions || [];

  const navItems: NavItem[] = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:read' },
    { to: '/requests', label: 'Contract Requests', icon: FilePlus2, permission: 'requests:read' },
    { to: '/my-requests', label: 'My Requests', icon: FilePlus2, permission: 'requests:read' },
    { to: '/tasks', label: 'My Tasks', icon: CheckSquare, permission: 'tasks:read' },
    { to: '/contracts', label: 'Contracts', icon: FileText, permission: 'contracts:read' },
    { to: '/repository', label: 'Repository', icon: FolderArchive, permission: 'contracts:read' },
    { to: '/templates', label: 'Document Templates', icon: FileCode2, permission: 'templates:read' },
    { to: '/clauses', label: 'Clause Library', icon: BookOpen, permission: 'clauses:read' },
    { to: '/forms', label: 'Dynamic Forms', icon: ClipboardList, permission: 'forms:read' },
    { to: '/workflows', label: 'Workflows', icon: GitBranch, permission: 'workflows:read' },
    { to: '/contract-types', label: 'Contract Types', icon: Settings2, permission: 'contracts:configure' },
    { to: '/counterparties', label: 'Counterparties', icon: Building2, permission: 'counterparties:read' },
    { to: '/departments', label: 'Departments', icon: Network, permission: 'departments:read' },
    { to: '/users', label: 'Users & Roles', icon: Users, permission: 'users:read' },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, permission: 'audit:read' },
    { to: '/reports', label: 'Reports', icon: BarChart3, badge: 'Phase 6' },
    { to: '/settings', label: 'Settings', icon: Settings, permission: 'organizations:read' },
  ];

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const res = await notificationsApi.list({ limit: 8 });
        if (active) {
          dispatch(setNotifications({ items: res.data, unreadCount: res.unreadCount }));
        }
      } catch {
        // Silent background notification poll
      }
    };
    loadNotifications();
    const timer = setInterval(loadNotifications, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [dispatch]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/repository?q=${encodeURIComponent(q)}` : '/repository');
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    dispatch(clearAuth());
    navigate('/login');
  };

  const handleMarkAllRead = async () => {
    await notificationsApi.markAllAsRead();
    dispatch(markAllReadLocal());
  };

  const handleNotifClick = async (id: string, contractId?: string | null) => {
    await notificationsApi.markAsRead(id);
    dispatch(markReadLocal(id));
    setNotifOpen(false);
    if (contractId) navigate(`/contracts/${contractId}`);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Sidebar */}
      <aside
        className={`flex shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold text-sm shadow-xs">
            VC
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-900">
                VerdictCLM
              </div>
              <div className="truncate text-[11px] font-medium text-slate-500">
                Enterprise Repository
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
          {navItems
            .filter((item) => !item.permission || hasPermission(perms, item.permission))
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      {item.badge}
                    </span>
                  )}
                  {!sidebarCollapsed && item.to === '/notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
        </nav>

        {!sidebarCollapsed && (
          <div className="border-t border-slate-200 p-3">
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              <div className="font-semibold text-slate-700">Phase 2 Active</div>
              <div className="mt-0.5">Creation, Templates & Workflows</div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => dispatch(toggleSidebar())}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              title="Toggle sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Organization Selector (Multi-tenant ready) */}
            <div className="hidden md:flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
              <Building className="h-3.5 w-3.5 text-indigo-600" />
              <span className="max-w-[160px] truncate">{organization?.name}</span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700">
                Active
              </span>
            </div>

            {/* Global Search */}
            <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search contracts, reference numbers, counterparties..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Center */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setUserMenuOpen(false);
                }}
                className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        You are all caught up.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleNotifClick(n.id, n.contractId)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                            !n.isRead ? 'bg-indigo-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                            {!n.isRead && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600 mt-1" />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                          <span className="mt-1 block text-[11px] text-slate-400">
                            {formatDateTime(n.createdAt)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-200 px-4 py-2 text-center">
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setUserMenuOpen(!userMenuOpen);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {user?.firstName?.[0]}
                  {user?.lastName?.[0]}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-slate-900 leading-tight">
                    {user?.firstName} {user?.lastName}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight">
                    {user?.roles?.[0]?.name || 'Member'}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-40">
                  <div className="border-b border-slate-100 px-4 py-2">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {user?.email}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {user?.department?.name || 'No department'}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <UserIcon className="h-4 w-4 text-slate-400" /> Account & Profile
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
