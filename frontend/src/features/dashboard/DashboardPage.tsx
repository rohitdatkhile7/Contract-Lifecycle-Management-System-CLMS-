import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  CheckCircle2,
  FileEdit,
  Clock,
  AlertCircle,
  DollarSign,
  CalendarClock,
  ArrowUpRight,
  Activity,
} from 'lucide-react';
import { dashboardApi } from '../../api/domain.api';
import { DashboardOverview } from '../../types';
import {
  STATUS_STYLE,
  daysUntil,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../../utils/formatters';
import { Badge, Card, LoadingSkeleton } from '../../components/ui/UiPrimitives';

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .getOverview()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  const { kpis } = data;
  const maxDeptCount = Math.max(1, ...data.byDepartment.map((d) => d.count));
  const maxCatCount = Math.max(1, ...data.byCategory.map((c) => c.count));

  const kpiCards = [
    {
      label: 'Total Contracts',
      value: kpis.totalContracts,
      sub: `${kpis.archivedContracts} archived`,
      icon: FileText,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Active Contracts',
      value: kpis.activeContracts,
      sub: `${kpis.approvedContracts} approved`,
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Draft / Under Review',
      value: kpis.draftContracts + kpis.underReviewContracts,
      sub: `${kpis.draftContracts} drafts · ${kpis.underReviewContracts} in review`,
      icon: FileEdit,
      color: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Expiring (Next 30d)',
      value: kpis.upcomingExpirations30,
      sub: `${kpis.upcomingExpirations90} within 90d · ${kpis.expiredContracts} expired`,
      icon: CalendarClock,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Active Contract Value',
      value: formatCurrency(kpis.activeContractValue, data.currency),
      sub: `Portfolio total: ${formatCurrency(kpis.totalContractValue, data.currency)}`,
      icon: DollarSign,
      color: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Expired Contracts',
      value: kpis.expiredContracts,
      sub: `${kpis.terminatedContracts} terminated`,
      icon: AlertCircle,
      color: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Executive Contract Overview
          </h1>
          <p className="text-sm text-slate-500">
            Real-time portfolio metrics, expiration tracking, and repository activity.
          </p>
        </div>
        <Link
          to="/contracts"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Open Repository <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${kpi.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Breakdowns: Status Distribution, Departments, Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Status Distribution</h2>
          <div className="space-y-3">
            {data.statusDistribution.length === 0 ? (
              <p className="text-xs text-slate-500">No contracts yet.</p>
            ) : (
              data.statusDistribution.map((item) => {
                const st = STATUS_STYLE[item.status];
                const pct = kpis.totalContracts
                  ? Math.round((item.count / kpis.totalContracts) * 100)
                  : 0;
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <Badge className={st.badgeClass}>{st.label}</Badge>
                      <span className="font-semibold text-slate-700">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Contracts by Department</h2>
          <div className="space-y-3">
            {data.byDepartment.length === 0 ? (
              <p className="text-xs text-slate-500">No department data yet.</p>
            ) : (
              data.byDepartment.map((dept) => (
                <div key={dept.departmentId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{dept.name}</span>
                    <span className="text-slate-500">
                      <strong className="text-slate-900">{dept.count}</strong> ·{' '}
                      {formatCurrency(dept.totalValue, data.currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.round((dept.count / maxDeptCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Contracts by Category</h2>
          <div className="space-y-3">
            {data.byCategory.length === 0 ? (
              <p className="text-xs text-slate-500">No category data yet.</p>
            ) : (
              data.byCategory.slice(0, 7).map((cat) => (
                <div key={cat.contractTypeId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 truncate max-w-[170px]">
                      {cat.name}
                    </span>
                    <span className="text-slate-500">
                      <strong className="text-slate-900">{cat.count}</strong> ·{' '}
                      {formatCurrency(cat.totalValue, data.currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500"
                      style={{ width: `${Math.round((cat.count / maxCatCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Upcoming Expirations, Recent Contracts, Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" /> Upcoming Expirations (90 Days)
            </h2>
            <Link to="/contracts" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {data.upcomingExpirations.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No active contracts expiring within 90 days.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingExpirations.map((c) => {
                const days = daysUntil(c.expirationDate);
                return (
                  <Link
                    key={c.id}
                    to={`/contracts/${c.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-medium text-slate-900 truncate">{c.title}</p>
                      <p className="text-xs text-slate-500">
                        {c.contractNumber} · {c.counterparty.name}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge
                        className={
                          days !== null && days <= 14
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }
                      >
                        {days !== null ? `${days}d left` : 'Soon'}
                      </Badge>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {formatDate(c.expirationDate)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-600" /> Recent Activity
            </h2>
            <Link to="/audit-logs" className="text-xs font-medium text-indigo-600 hover:underline">
              Audit Log
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentActivities.map((act) => (
              <div key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-medium text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                      {act.action}
                    </span>
                    <span className="text-xs text-slate-500">{act.entityType}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 truncate">
                    By {act.actor ? `${act.actor.firstName} ${act.actor.lastName}` : 'System'}
                    {(act.metadata as any)?.contractNumber
                      ? ` · ${(act.metadata as any).contractNumber}`
                      : ''}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {formatDateTime(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recently Created Contracts */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Recently Created Contracts</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Reference</th>
                <th className="py-2.5 pr-4">Title</th>
                <th className="py-2.5 pr-4">Counterparty</th>
                <th className="py-2.5 pr-4">Department</th>
                <th className="py-2.5 pr-4">Value</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentContracts.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                    {c.contractNumber}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    <Link to={`/contracts/${c.id}`} className="hover:text-indigo-600">
                      {c.title}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600">{c.counterparty.name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{c.department.name}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {formatCurrency(c.contractValue, c.currency)}
                  </td>
                  <td className="py-2.5">
                    <Badge className={STATUS_STYLE[c.status].badgeClass}>
                      {STATUS_STYLE[c.status].label}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
