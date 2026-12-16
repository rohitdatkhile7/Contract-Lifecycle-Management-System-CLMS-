import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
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
  FilePlus2,
  Search,
  LogOut,
  User as UserIcon,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCheck,
  Building,
  CheckSquare,
  FileCode2,
  BookOpen,
  ClipboardList,
  GitBranch,
  Settings2,
  PenTool,
  Plus,
  Sun,
  Moon,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { clearAuth } from '../../store/slices/authSlice';
import {
  markAllReadLocal,
  markReadLocal,
  setNotifications,
} from '../../store/slices/notificationSlice';
import {
  setMobileSidebarOpen,
  toggleSidebar,
  toggleTheme,
} from '../../store/slices/uiSlice';
import { authApi } from '../../api/auth.api';
import { notificationsApi } from '../../api/domain.api';
import { hasPermission } from '../../utils/permissions';
import { formatDateTime } from '../../utils/formatters';
import { TIMINGS, dropdownVariants, modalBackdropVariants, drawerLeftVariants } from '../../design-system/motion';
import { AnimatedNumber, PageTransition, Tooltip } from '../motion';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const BREADCRUMB_LABELS: Record<string, string> = {
  dashboard: 'Overview',
  tasks: 'My Tasks',
  'my-requests': 'My Requests',
  contracts: 'Contracts',
  requests: 'Contract Requests',
  repository: 'Repository',
  counterparties: 'Counterparties',
  'contract-types': 'Contract Types',
  templates: 'Templates',
  clauses: 'Clause Library',
  drafting: 'Drafting Workspace',
  draft: 'Draft Editor',
  forms: 'Dynamic Forms',
  workflows: 'Workflows',
  builder: 'Builder',
  users: 'Users & Roles',
  departments: 'Departments',
  notifications: 'Notifications',
  'audit-logs': 'Audit Logs',
  settings: 'Settings',
  profile: 'Account Profile',
  reports: 'Reports',
};

export function AppShell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const outlet = useOutlet();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  const { user, organization } = useAppSelector((s) => s.auth);
  const { sidebarCollapsed, mobileSidebarOpen, theme } = useAppSelector((s) => s.ui);
  const { items: notifications, unreadCount } = useAppSelector((s) => s.notifications);

  const [searchTerm, setSearchTerm] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  const perms = user?.permissions || [];

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        title: 'WORKSPACE',
        items: [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:read' },
          { to: '/tasks', label: 'My Tasks', icon: CheckSquare, permission: 'tasks:read' },
          { to: '/my-requests', label: 'My Requests', icon: FilePlus2, permission: 'requests:read' },
        ],
      },
      {
        title: 'CONTRACT MANAGEMENT',
        items: [
          { to: '/contracts', label: 'All Contracts', icon: FileText, permission: 'contracts:read' },
          { to: '/requests', label: 'Contract Requests', icon: FilePlus2, permission: 'requests:read' },
          { to: '/repository', label: 'Repository', icon: FolderArchive, permission: 'contracts:read' },
          { to: '/counterparties', label: 'Counterparties', icon: Building2, permission: 'counterparties:read' },
        ],
      },
      {
        title: 'AUTHORING',
        items: [
          { to: '/contract-types', label: 'Contract Types', icon: Settings2, permission: 'contracts:configure' },
          { to: '/templates', label: 'Templates', icon: FileCode2, permission: 'templates:read' },
          { to: '/clauses', label: 'Clause Library', icon: BookOpen, permission: 'clauses:read' },
          { to: '/drafting', label: 'Drafting Workspace', icon: PenTool, permission: 'drafts:read' },
        ],
      },
      {
        title: 'AUTOMATION',
        items: [
          { to: '/workflows', label: 'Workflows', icon: GitBranch, permission: 'workflows:read' },
          { to: '/forms', label: 'Dynamic Forms', icon: ClipboardList, permission: 'forms:read' },
        ],
      },
      {
        title: 'ADMINISTRATION',
        items: [
          { to: '/users', label: 'Users & Roles', icon: Users, permission: 'users:read' },
          { to: '/departments', label: 'Departments', icon: Network, permission: 'departments:read' },
          { to: '/notifications', label: 'Notifications', icon: Bell },
          { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, permission: 'audit:read' },
          { to: '/settings', label: 'Settings', icon: Settings, permission: 'organizations:read' },
        ],
      },
    ],
    []
  );

  // Close mobile drawer & dropdowns on navigation, scroll workspace top smoothly
  useEffect(() => {
    dispatch(setMobileSidebarOpen(false));
    setNotifOpen(false);
    setUserMenuOpen(false);
    setQuickCreateOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, dispatch]);

  // Global keyboard shortcut (Ctrl/Cmd + K) for search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setUserMenuOpen(false);
        setQuickCreateOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const res = await notificationsApi.list({ limit: 8 });
        if (active) {
          dispatch(setNotifications({ items: res.data, unreadCount: res.unreadCount }));
        }
      } catch {
        // Silent background poll
      }
    };
    loadNotifications();
    const timer = setInterval(loadNotifications, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [dispatch]);

  const breadcrumbs = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean);
    return segments.map((seg, i) => {
      const path = '/' + segments.slice(0, i + 1).join('/');
      const isUuid = /^[0-9a-f-]{32,}$/i.test(seg);
      const label = isUuid ? 'Details' : BREADCRUMB_LABELS[seg] || seg;
      return { path, label };
    });
  }, [location.pathname]);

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

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand + Org Switcher */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-subtle px-3.5">
        <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-white font-bold text-xs shadow-xs">
            VC
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-primary">
                VerdictCLM
              </div>
              <div className="truncate text-[11px] text-muted">{organization?.name}</div>
            </div>
          )}
        </Link>
        <button
          onClick={() => dispatch(toggleSidebar())}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex rounded-md p-1.5 text-muted hover:bg-hover hover:text-primary cursor-pointer"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {/* Organization Badge */}
      {!collapsed && (
        <div className="px-3 pt-3 pb-1">
          <div className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/60 px-2.5 py-1.5 text-xs">
            <span className="flex items-center gap-2 min-w-0">
              <Building className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="truncate font-medium text-primary">{organization?.name}</span>
            </span>
            <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-medium text-success">
              Live
            </span>
          </div>
        </div>
      )}

      {/* Grouped Navigation */}
      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.permission || hasPermission(perms, item.permission)
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title} className="space-y-0.5">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {group.title}
                </div>
              )}
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Tooltip key={item.to} content={item.label} side="right" disabled={!collapsed}>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        `group relative w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                          isActive
                            ? 'bg-accent-soft text-primary'
                            : 'text-secondary hover:bg-hover hover:text-primary'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active-indicator"
                              transition={TIMINGS.sidebar}
                              className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-accent"
                            />
                          )}
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 transition-colors ${
                                isActive ? 'text-accent' : 'text-muted group-hover:text-primary'
                              }`}
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </span>
                          {!collapsed && item.to === '/notifications' && unreadCount > 0 && (
                            <span className="rounded-full bg-accent px-1.5 py-0.2 text-[10px] font-semibold text-white">
                              <AnimatedNumber value={unreadCount} />
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </Tooltip>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom User & Theme Footer */}
      <div className="border-t border-subtle p-2.5">
        <Link
          to="/profile"
          title={collapsed ? `${user?.firstName} ${user?.lastName}` : undefined}
          className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-hover transition-colors"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-primary">
                {user?.firstName} {user?.lastName}
              </div>
              <div className="truncate text-[10px] text-muted">
                {user?.roles?.[0]?.name || 'Member'}
              </div>
            </div>
          )}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-app text-primary">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        animate={{ width: sidebarCollapsed ? 68 : 252 }}
        transition={TIMINGS.sidebar}
        className="hidden lg:flex shrink-0 flex-col border-r border-subtle bg-sidebar overflow-hidden"
      >
        {renderSidebarContent(sidebarCollapsed)}
      </motion.aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <motion.div
            variants={modalBackdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={() => dispatch(setMobileSidebarOpen(false))}
            className="fixed inset-0 z-50 flex lg:hidden bg-black/65 backdrop-blur-xs"
          >
            <motion.aside
              variants={drawerLeftVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="relative w-64 h-full border-r border-subtle bg-sidebar"
            >
              <button
                onClick={() => dispatch(setMobileSidebarOpen(false))}
                aria-label="Close navigation"
                className="absolute right-2.5 top-3.5 rounded-md p-1 text-muted hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
              {renderSidebarContent(false)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-subtle bg-sidebar px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => dispatch(setMobileSidebarOpen(true))}
              aria-label="Open navigation"
              className="lg:hidden rounded-lg p-1.5 text-secondary hover:bg-hover hover:text-primary cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-muted">Workspace</span>
              {breadcrumbs.map((b, i) => (
                <React.Fragment key={b.path}>
                  <ChevronRight className="h-3.5 w-3.5 text-muted shrink-0" />
                  <Link
                    to={b.path}
                    className={`truncate ${
                      i === breadcrumbs.length - 1
                        ? 'font-medium text-primary'
                        : 'text-secondary hover:text-primary'
                    }`}
                  >
                    {b.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>

            {/* Global Search */}
            <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-sm ml-auto md:ml-4">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search contracts, refs, parties..."
                className="h-8 w-full rounded-lg border border-subtle bg-input pl-8 pr-14 text-xs text-primary focus:border-accent"
              />
              <kbd className="pointer-events-none hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center rounded border border-subtle bg-elevated px-1.5 py-0.5 text-[10px] font-mono text-muted">
                ⌘K
              </kbd>
            </form>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Quick Create */}
            <div className="relative">
              <button
                onClick={() => {
                  setQuickCreateOpen(!quickCreateOpen);
                  setNotifOpen(false);
                  setUserMenuOpen(false);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Create</span>
              </button>

              <AnimatePresence>
                {quickCreateOpen && (
                  <motion.div
                    variants={dropdownVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 mt-2 w-52 rounded-xl border border-strong bg-elevated py-1.5 shadow-2xl z-40"
                  >
                    {hasPermission(perms, 'requests:create') && (
                      <button
                        onClick={() => navigate('/requests?new=1')}
                        className="flex w-full items-center gap-2 px-3.5 py-2 text-xs text-primary hover:bg-hover cursor-pointer"
                      >
                        <FilePlus2 className="h-3.5 w-3.5 text-accent" /> New Contract Request
                      </button>
                    )}
                    {hasPermission(perms, 'contracts:create') && (
                      <button
                        onClick={() => navigate('/contracts?new=1')}
                        className="flex w-full items-center gap-2 px-3.5 py-2 text-xs text-primary hover:bg-hover cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-info" /> New Contract Record
                      </button>
                    )}
                    {hasPermission(perms, 'templates:manage') && (
                      <button
                        onClick={() => navigate('/templates')}
                        className="flex w-full items-center gap-2 px-3.5 py-2 text-xs text-primary hover:bg-hover cursor-pointer"
                      >
                        <FileCode2 className="h-3.5 w-3.5 text-success" /> Document Templates
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Theme Toggle */}
            <button
              onClick={() => dispatch(toggleTheme())}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-subtle bg-surface text-secondary hover:bg-hover hover:text-primary transition-colors cursor-pointer overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={{ opacity: 0, rotate: -25, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 25, scale: 0.8 }}
                  transition={TIMINGS.micro}
                  className="flex items-center justify-center"
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </motion.span>
              </AnimatePresence>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setUserMenuOpen(false);
                  setQuickCreateOpen(false);
                }}
                aria-label="Open notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-subtle bg-surface text-secondary hover:bg-hover hover:text-primary transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <motion.span
                    key={unreadCount}
                    initial={{ scale: 0.75 }}
                    animate={{ scale: 1 }}
                    transition={TIMINGS.micro}
                    className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white tabular-nums"
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </motion.span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    variants={dropdownVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-strong bg-elevated shadow-2xl z-40 overflow-hidden"
                  >
                    <div className="flex items-center justify-between border-b border-subtle px-4 py-3">
                      <span className="text-xs font-semibold text-primary">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-subtle">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-muted">
                          All caught up.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => handleNotifClick(n.id, n.contractId)}
                            className={`w-full text-left px-4 py-3 hover:bg-hover transition-colors cursor-pointer ${
                              !n.isRead ? 'bg-accent-soft/40' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-primary">{n.title}</span>
                              {!n.isRead && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-accent mt-1" />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-secondary line-clamp-2">
                              {n.message}
                            </p>
                            <span className="mt-1 block text-[10px] text-muted tabular-nums">
                              {formatDateTime(n.createdAt)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                    <div className="border-t border-subtle px-4 py-2 text-center bg-surface">
                      <button
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/notifications');
                        }}
                        className="text-xs font-medium text-accent hover:underline cursor-pointer"
                      >
                        View all notifications
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setUserMenuOpen(!userMenuOpen);
                  setNotifOpen(false);
                  setQuickCreateOpen(false);
                }}
                className="flex h-8 items-center gap-2 rounded-lg border border-subtle bg-surface px-2 hover:bg-hover transition-colors cursor-pointer"
              >
                <div className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">
                  {user?.firstName?.[0]}
                  {user?.lastName?.[0]}
                </div>
                <span className="hidden sm:inline text-xs font-medium text-primary max-w-[110px] truncate">
                  {user?.firstName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    variants={dropdownVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-strong bg-elevated py-1.5 shadow-2xl z-40"
                  >
                    <div className="border-b border-subtle px-4 py-2">
                      <div className="text-xs font-semibold text-primary truncate">
                        {user?.firstName} {user?.lastName}
                      </div>
                      <div className="text-[11px] text-muted truncate">{user?.email}</div>
                    </div>
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2 text-xs text-primary hover:bg-hover cursor-pointer"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-muted" /> Account & Profile
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-4 py-2 text-xs text-danger hover:bg-danger-soft cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition routeKey={location.pathname} className="mx-auto max-w-[1400px]">
              {outlet}
            </PageTransition>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
