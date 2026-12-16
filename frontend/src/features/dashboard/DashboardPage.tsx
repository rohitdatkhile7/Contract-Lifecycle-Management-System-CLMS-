import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  CheckCircle2,
  FileEdit,
  CalendarClock,
  DollarSign,
  CheckSquare,
  RefreshCw,
  ArrowUpRight,
  Activity,
  Clock,
  GitBranch,
  Plus,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from 'recharts';
import { dashboardApi } from '../../api/domain.api';
import { tasksApi, workflowsApi } from '../../api/phase2.api';
import { DashboardOverview, TaskItem, WorkflowInstance } from '../../types';
import {
  STATUS_STYLE,
  TASK_STATUS_STYLE,
  daysUntil,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../../utils/formatters';
import { useAppSelector } from '../../store/hooks';
import { hasPermission } from '../../utils/permissions';
import {
  Badge,
  Button,
  Card,
  MetricCard,
  PageHeader,
} from '../../components/ui/UiPrimitives';
import { DashboardSkeleton } from '../../components/skeletons';
import { LoadingOverlay } from '../../components/loaders';
import { AnimatedNumber } from '../../components/motion';
import { usePageLoading } from '../../hooks/usePageLoading';
import { getApiErrorMessage } from '../../api/axiosClient';

const CHART_PALETTE = ['#9a5cf0', '#6366f1', '#22c55e', '#38bdf8', '#f59e0b', '#ec4899'];

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: '8px',
  color: 'var(--text-primary)',
  fontSize: '12px',
};

export function DashboardPage() {
  const permissions = useAppSelector((s) => s.auth.user?.permissions);
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [myTasks, setMyTasks] = useState<TaskItem[]>([]);
  const [workflowInstances, setWorkflowInstances] = useState<WorkflowInstance[]>([]);
  const { initialLoading, isRefreshing, error, runLoad } = usePageLoading(true);
  const [horizonDays, setHorizonDays] = useState<30 | 60 | 90>(90);

  const loadDashboard = useCallback(async () => {
    await runLoad(
      async () => {
        const [overview, tasks, instances] = await Promise.all([
          dashboardApi.getOverview(),
          hasPermission(permissions, 'tasks:read')
            ? tasksApi.list({ scope: 'mine' }).catch(() => [])
            : Promise.resolve([]),
          hasPermission(permissions, 'workflows:read')
            ? workflowsApi.listInstances().catch(() => [])
            : Promise.resolve([]),
        ]);
        setData(overview);
        setMyTasks(tasks);
        setWorkflowInstances(instances);
      },
      (err) => getApiErrorMessage(err, 'Failed to load dashboard metrics')
    );
  }, [permissions, runLoad]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (initialLoading) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return (
      <Card className="p-8 text-center">
        <div className="text-sm font-medium text-primary">{error}</div>
        <Button variant="outline" size="sm" className="mt-3" onClick={loadDashboard}>
          Retry
        </Button>
      </Card>
    );
  }

  if (!data) return null;

  const { kpis } = data;
  const openTasks = myTasks.filter((t) =>
    ['PENDING', 'IN_PROGRESS', 'OVERDUE'].includes(t.status)
  );
  const overdueTasks = myTasks.filter((t) => t.status === 'OVERDUE');

  const filteredExpirations = data.upcomingExpirations.filter((c) => {
    const d = daysUntil(c.expirationDate);
    return d === null ? true : d <= horizonDays;
  });

  const statusChartData = data.statusDistribution.map((s) => ({
    name: STATUS_STYLE[s.status]?.label || s.status,
    count: s.count,
  }));

  const categoryChartData = data.byCategory.slice(0, 7).map((c) => ({
    name: c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name,
    fullName: c.name,
    count: c.count,
    value: Number(c.totalValue || 0),
  }));

  const deptChartData = data.byDepartment.slice(0, 7).map((d) => ({
    name: d.name.length > 14 ? `${d.name.slice(0, 13)}…` : d.name,
    fullName: d.name,
    count: d.count,
    value: Number(d.totalValue || 0),
  }));

  const expirationTimelineData = [
    { window: '0–14d', count: data.upcomingExpirations.filter((c) => (daysUntil(c.expirationDate) ?? 999) <= 14).length },
    {
      window: '15–30d',
      count: data.upcomingExpirations.filter((c) => {
        const d = daysUntil(c.expirationDate) ?? 999;
        return d > 14 && d <= 30;
      }).length,
    },
    {
      window: '31–60d',
      count: data.upcomingExpirations.filter((c) => {
        const d = daysUntil(c.expirationDate) ?? 999;
        return d > 30 && d <= 60;
      }).length,
    },
    {
      window: '61–90d',
      count: data.upcomingExpirations.filter((c) => {
        const d = daysUntil(c.expirationDate) ?? 999;
        return d > 60 && d <= 90;
      }).length,
    },
  ];

  return (
    <LoadingOverlay loading={isRefreshing}>
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          subtitle="Monitor your contracts, workflows and business commitments."
          actions={
            <>
              <select
                value={horizonDays}
                onChange={(e) => setHorizonDays(Number(e.target.value) as 30 | 60 | 90)}
                aria-label="Expiration horizon window"
                className="h-8.5 rounded-lg border px-2.5 text-xs font-medium"
              >
                <option value={30}>Next 30 days</option>
                <option value={60}>Next 60 days</option>
                <option value={90}>Next 90 days</option>
              </select>
              <Button
                variant="outline"
                onClick={loadDashboard}
                loading={isRefreshing}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
              {hasPermission(permissions, 'requests:create') && (
                <Link
                  to="/requests?new=1"
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-strong bg-surface px-3 text-xs sm:text-sm font-medium text-primary hover:bg-hover transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" /> New Request
                </Link>
              )}
              <Link
                to="/contracts"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-accent-hover transition-colors"
              >
                Repository <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          }
        />

        {/* 6 Database-Driven KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <MetricCard
            label="Total Contracts"
            value={<AnimatedNumber value={kpis.totalContracts} />}
            sub={`${kpis.archivedContracts} archived · ${kpis.expiredContracts} expired`}
            icon={<FileText className="h-4.5 w-4.5" />}
            tone="accent"
          />
          <MetricCard
            label="Active Contracts"
            value={<AnimatedNumber value={kpis.activeContracts} />}
            sub={`${kpis.approvedContracts} approved pending activation`}
            icon={<CheckCircle2 className="h-4.5 w-4.5" />}
            tone="success"
          />
          <MetricCard
            label="Pending Drafts"
            value={<AnimatedNumber value={kpis.draftContracts + kpis.underReviewContracts} />}
            sub={`${kpis.draftContracts} drafts · ${kpis.underReviewContracts} in review`}
            icon={<FileEdit className="h-4.5 w-4.5" />}
            tone="info"
          />
          <MetricCard
            label="Pending Tasks"
            value={<AnimatedNumber value={openTasks.length} />}
            sub={`${overdueTasks.length} overdue assigned to you`}
            icon={<CheckSquare className="h-4.5 w-4.5" />}
            tone={overdueTasks.length > 0 ? 'danger' : 'neutral'}
          />
          <MetricCard
            label={`Expiring (${horizonDays}d)`}
            value={
              <AnimatedNumber
                value={horizonDays === 30 ? kpis.upcomingExpirations30 : filteredExpirations.length}
              />
            }
            sub={`${kpis.upcomingExpirations90} within 90d window`}
            icon={<CalendarClock className="h-4.5 w-4.5" />}
            tone="warning"
          />
          <MetricCard
            label="Total Contract Value"
            value={
              <AnimatedNumber
                value={Number(kpis.totalContractValue || 0)}
                format={(v) => formatCurrency(v, data.currency)}
              />
            }
            sub={`Active portfolio: ${formatCurrency(kpis.activeContractValue, data.currency)}`}
            icon={<DollarSign className="h-4.5 w-4.5" />}
            tone="accent"
          />
        </div>

      {/* Data Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-primary">Contract Lifecycle Distribution</h2>
              <p className="text-xs text-muted">Live breakdown across all repository statuses</p>
            </div>
          </div>
          {statusChartData.length === 0 ? (
            <p className="py-12 text-center text-xs text-secondary">No contracts recorded yet.</p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border-subtle)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--bg-hover)', opacity: 0.35 }} />
                  <Bar dataKey="count" name="Contracts" radius={[5, 5, 0, 0]}>
                    {statusChartData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-primary">Contracts by Category</h2>
              <p className="text-xs text-muted">Top contract categories by repository count</p>
            </div>
          </div>
          {categoryChartData.length === 0 ? (
            <p className="py-12 text-center text-xs text-secondary">No category data yet.</p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
                >
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--bg-hover)', opacity: 0.35 }}
                    formatter={(value: any, _name: any, props: any) => [
                      `${value} (${formatCurrency(props.payload.value, data.currency)})`,
                      props.payload.fullName,
                    ]}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-primary">Department Distribution</h2>
              <p className="text-xs text-muted">Active and historical contracts per department</p>
            </div>
          </div>
          {deptChartData.length === 0 ? (
            <p className="py-12 text-center text-xs text-secondary">No department data yet.</p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border-subtle)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--bg-hover)', opacity: 0.35 }}
                    formatter={(value: any, _name: any, props: any) => [
                      `${value} contracts · ${formatCurrency(props.payload.value, data.currency)}`,
                      props.payload.fullName,
                    ]}
                  />
                  <Bar dataKey="count" fill="#22c55e" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-primary">Upcoming Expiration Timeline</h2>
              <p className="text-xs text-muted">90-day renewal bucket breakdown</p>
            </div>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expirationTimelineData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="window"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--bg-hover)', opacity: 0.35 }} />
                <Bar dataKey="count" name="Expiring Contracts" fill="#f59e0b" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Operational Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* My Pending Tasks */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-accent" /> My Pending Tasks
            </h2>
            <Link to="/tasks" className="text-xs font-medium text-accent hover:underline">
              All Tasks
            </Link>
          </div>
          {openTasks.length === 0 ? (
            <p className="py-8 text-center text-xs text-secondary">
              You have no pending drafting or review tasks.
            </p>
          ) : (
            <div className="divide-y divide-subtle">
              {openTasks.slice(0, 5).map((task) => {
                return (
                  <div key={task.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={task.contract?.id ? `/contracts/${task.contract.id}` : '/tasks'}
                        className="text-xs sm:text-sm font-medium text-primary hover:text-accent truncate block"
                      >
                        {task.title}
                      </Link>
                      <p className="text-[11px] text-muted truncate tabular-nums">
                        Due {task.dueDate ? formatDate(task.dueDate) : 'Unscheduled'}
                      </p>
                    </div>
                    <Badge className={TASK_STATUS_STYLE[task.status]}>
                      {task.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Upcoming Expiration Alerts */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <Clock className="h-4 w-4 text-warning" /> Expiration Alerts ({horizonDays}d)
            </h2>
            <Link to="/contracts" className="text-xs font-medium text-accent hover:underline">
              View all
            </Link>
          </div>
          {filteredExpirations.length === 0 ? (
            <p className="text-xs text-secondary py-8 text-center">
              No active contracts expiring within {horizonDays} days.
            </p>
          ) : (
            <div className="divide-y divide-subtle">
              {filteredExpirations.slice(0, 5).map((c) => {
                const days = daysUntil(c.expirationDate);
                return (
                  <Link
                    key={c.id}
                    to={`/contracts/${c.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-hover/50 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-xs sm:text-sm font-medium text-primary truncate">{c.title}</p>
                      <p className="text-[11px] text-secondary truncate tabular-nums">
                        {c.contractNumber} · {c.counterparty.name}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge
                        className={
                          days !== null && days <= 14
                            ? 'bg-danger-soft text-danger border-danger/25'
                            : 'bg-warning-soft text-warning border-warning/25'
                        }
                      >
                        {days !== null ? `${days}d left` : 'Soon'}
                      </Badge>
                      <div className="mt-0.5 text-[11px] text-muted tabular-nums">
                        {formatDate(c.expirationDate)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        {/* Recent Workflow Executions */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-info" /> Recent Workflow Runs
            </h2>
            <Link to="/workflows" className="text-xs font-medium text-accent hover:underline">
              Workflows
            </Link>
          </div>
          {workflowInstances.length === 0 ? (
            <p className="py-8 text-center text-xs text-secondary">
              No workflow executions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-subtle">
              {workflowInstances.slice(0, 5).map((wf) => (
                <div key={wf.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-primary truncate">
                      {wf.workflowVersion?.workflow?.name || 'Workflow Run'}
                    </div>
                    <div className="text-[11px] text-muted truncate tabular-nums">
                      {wf.contract?.contractNumber || wf.request?.requestNumber || 'System'} ·{' '}
                      {formatDateTime(wf.startedAt)}
                    </div>
                  </div>
                  <Badge
                    className={
                      wf.status === 'COMPLETED'
                        ? 'bg-success-soft text-success border-success/25'
                        : wf.status === 'FAILED'
                          ? 'bg-danger-soft text-danger border-danger/25'
                          : 'bg-info-soft text-info border-info/25'
                    }
                  >
                    {wf.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recently Created Contracts + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-primary">Recently Created Contracts</h2>
            <Link to="/contracts" className="text-xs font-medium text-accent hover:underline">
              Open Repository →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-subtle text-[11px] font-medium uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-3">Reference</th>
                  <th className="py-2.5 pr-3">Title</th>
                  <th className="py-2.5 pr-3">Counterparty</th>
                  <th className="py-2.5 pr-3">Value</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {data.recentContracts.map((c) => (
                  <tr key={c.id} className="hover:bg-hover/50 transition-colors">
                    <td className="py-2.5 pr-3 font-mono text-xs text-secondary tabular-nums whitespace-nowrap">
                      {c.contractNumber}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-primary">
                      <Link to={`/contracts/${c.id}`} className="hover:text-accent transition-colors">
                        {c.title}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-secondary whitespace-nowrap">
                      {c.counterparty.name}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-primary tabular-nums whitespace-nowrap">
                      {formatCurrency(c.contractValue, c.currency)}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <Badge
                        className={STATUS_STYLE[c.status].badgeClass}
                        dotClass={STATUS_STYLE[c.status].dotColor}
                      >
                        {STATUS_STYLE[c.status].label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" /> Recent Activity
            </h2>
            <Link to="/audit-logs" className="text-xs font-medium text-accent hover:underline">
              Audit Log
            </Link>
          </div>
          <div className="divide-y divide-subtle">
            {data.recentActivities.slice(0, 6).map((act) => (
              <div key={act.id} className="py-2.5 flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-medium text-accent bg-accent-soft px-1.5 py-0.5 rounded">
                      {act.action}
                    </span>
                    <span className="text-[11px] text-muted">{act.entityType}</span>
                  </div>
                  <p className="mt-1 text-xs text-secondary truncate">
                    By {act.actor ? `${act.actor.firstName} ${act.actor.lastName}` : 'System'}
                    {(act.metadata as any)?.contractNumber
                      ? ` · ${(act.metadata as any).contractNumber}`
                      : ''}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-muted tabular-nums">
                  {formatDateTime(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
    </LoadingOverlay>
  );
}
