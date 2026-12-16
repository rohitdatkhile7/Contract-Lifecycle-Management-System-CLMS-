import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Play,
  CheckCircle2,
  UserPlus,
  AlertTriangle,
  FileEdit,
  Search,
} from 'lucide-react';
import { usersApi } from '../../api/domain.api';
import { tasksApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { TaskItem, UserSummary } from '../../types';
import { PRIORITY_STYLE, TASK_STATUS_STYLE, formatDate } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
} from '../../components/ui/UiPrimitives';
import { ListSkeleton } from '../../components/skeletons';
import { LoadingOverlay } from '../../components/loaders';
import { AnimatedTabs } from '../../components/motion';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

const PRIORITY_RANK = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

export function TasksPage() {
  const dispatch = useAppDispatch();
  const [scope, setScope] = useState<'mine' | 'team' | 'all'>('mine');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority'>('dueDate');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const { initialLoading, isRefreshing, error, runLoad } = usePageLoading(true);

  const [completeTarget, setCompleteTarget] = useState<TaskItem | null>(null);
  const [completionNote, setCompletionNote] = useState('');
  const [reassignTarget, setReassignTarget] = useState<TaskItem | null>(null);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');

  const loadTasks = useCallback(async () => {
    await runLoad(
      async () => {
        const data = await tasksApi.list({
          scope,
          ...(statusFilter ? { status: statusFilter } : {}),
        });
        setTasks(data);
      },
      (err) => getApiErrorMessage(err, 'Failed to load workflow tasks')
    );
  }, [scope, statusFilter, runLoad]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const displayedTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? tasks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.contract?.title || '').toLowerCase().includes(q) ||
            (t.contract?.contractNumber || '').toLowerCase().includes(q)
        )
      : tasks;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'priority') {
        return (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
      }
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ad - bd;
    });
  }, [tasks, query, sortBy]);

  const handleStart = async (id: string) => {
    try {
      await tasksApi.start(id);
      dispatch(pushToast({ type: 'success', title: 'Task started' }));
      loadTasks();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleComplete = async () => {
    if (!completeTarget) return;
    try {
      await tasksApi.complete(completeTarget.id, { completionNote });
      dispatch(pushToast({ type: 'success', title: 'Task completed & workflow advanced' }));
      setCompleteTarget(null);
      setCompletionNote('');
      loadTasks();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const openReassign = async (t: TaskItem) => {
    setReassignTarget(t);
    const res = await usersApi.list({ limit: 100, isActive: 'true' }).catch(() => ({ data: [] }));
    setUsers(res.data);
    setSelectedUserId(t.assignedUser?.id || res.data[0]?.id || '');
  };

  const handleReassign = async () => {
    if (!reassignTarget || !selectedUserId) return;
    try {
      await tasksApi.reassign(reassignTarget.id, selectedUserId);
      dispatch(pushToast({ type: 'success', title: 'Task reassigned' }));
      setReassignTarget(null);
      loadTasks();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    }
  };

  const handleCheckOverdue = async () => {
    const res = await tasksApi.markOverdue();
    dispatch(pushToast({ type: 'info', title: `${res.overdueCount} overdue task(s) updated` }));
    loadTasks();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workflow Tasks & Assignments"
        subtitle="Execute drafting and data-collection assignments driven by published workflows."
        actions={
          <PermissionGate permission="tasks:manage">
            <Button variant="outline" onClick={handleCheckOverdue}>
              <AlertTriangle className="h-3.5 w-3.5 text-warning" /> Check Overdue
            </Button>
          </PermissionGate>
        }
      />

      <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <AnimatedTabs
          variant="pill"
          layoutId="tasks-scope-tabs"
          activeTab={scope}
          onChange={setScope}
          tabs={[
            { key: 'mine', label: 'My Tasks' },
            { key: 'team', label: 'Team Tasks' },
            { key: 'all', label: 'All Tasks' },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tasks..."
              className="w-44 rounded-lg border py-1.5 pl-8 pr-2.5 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            {Object.keys(TASK_STATUS_STYLE).map((st) => (
              <option key={st} value={st}>
                {st.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority')}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
          >
            <option value="dueDate">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
          </select>
        </div>
      </Card>

      {error && tasks.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="text-sm font-medium text-primary">{error}</div>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadTasks}>
            Retry
          </Button>
        </Card>
      ) : initialLoading ? (
        <ListSkeleton rows={5} />
      ) : displayedTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No tasks in this view"
          description="Tasks appear automatically when contract requests enter drafting workflows."
        />
      ) : (
        <LoadingOverlay loading={isRefreshing}>
          <div className="space-y-2.5">
          {displayedTasks.map((t) => {
            return (
              <Card
                key={t.id}
                hover
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-primary">{t.title}</span>
                    <Badge className={TASK_STATUS_STYLE[t.status]}>
                      {t.status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge className={PRIORITY_STYLE[t.priority]}>{t.priority}</Badge>
                    {t.stepInstance?.step && (
                      <Badge className="bg-accent-soft text-accent border-accent/25">
                        {t.stepInstance.step.stepType}
                      </Badge>
                    )}
                  </div>
                  {t.description && <p className="text-xs text-secondary">{t.description}</p>}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
                    <span>
                      Assignee:{' '}
                      <strong className="text-secondary font-medium">
                        {t.assignedUser
                          ? `${t.assignedUser.firstName} ${t.assignedUser.lastName}`
                          : 'Unassigned'}
                      </strong>
                    </span>
                    <span className="tabular-nums">Due: {formatDate(t.dueDate)}</span>
                    {t.contract && (
                      <Link
                        to={`/contracts/${t.contract.id}`}
                        className="font-mono text-accent hover:underline"
                      >
                        {t.contract.contractNumber} — {t.contract.title}
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {t.contract && (
                    <Link
                      to={`/contracts/${t.contract.id}/draft`}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-strong bg-surface px-2.5 text-xs font-medium text-primary hover:bg-hover transition-colors"
                    >
                      <FileEdit className="h-3.5 w-3.5" /> Draft
                    </Link>
                  )}
                  <PermissionGate permission="tasks:manage">
                    {(t.status === 'PENDING' || t.status === 'OVERDUE') && (
                      <Button size="sm" variant="outline" onClick={() => handleStart(t.id)}>
                        <Play className="h-3.5 w-3.5" /> Start
                      </Button>
                    )}
                    {t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && (
                      <>
                        <Button size="sm" onClick={() => setCompleteTarget(t)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openReassign(t)}
                          title="Reassign task"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </PermissionGate>
                </div>
              </Card>
            );
          })}
          </div>
        </LoadingOverlay>
      )}

      <Modal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title={`Complete Task — ${completeTarget?.title}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={completionNote}
            onChange={(e) => setCompletionNote(e.target.value)}
            placeholder="Optional completion notes..."
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCompleteTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleComplete}>Mark Completed</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title="Reassign Task"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.firstName} {u.lastName} ({u.email})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReassignTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleReassign}>Reassign</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
