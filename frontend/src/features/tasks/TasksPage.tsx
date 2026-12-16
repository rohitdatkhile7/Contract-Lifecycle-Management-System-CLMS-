import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Play, CheckCircle2, UserPlus, AlertTriangle, FileEdit } from 'lucide-react';
import { usersApi } from '../../api/domain.api';
import { tasksApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { TaskItem, TaskStatus, UserSummary } from '../../types';
import { formatDate } from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  Modal,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';

const TASK_STATUS_STYLE: Record<TaskStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 border-sky-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  OVERDUE: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function TasksPage() {
  const dispatch = useAppDispatch();
  const [scope, setScope] = useState<'mine' | 'team' | 'all'>('mine');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [completeTarget, setCompleteTarget] = useState<TaskItem | null>(null);
  const [completionNote, setCompletionNote] = useState('');
  const [reassignTarget, setReassignTarget] = useState<TaskItem | null>(null);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await tasksApi.list({
        scope,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setTasks(data);
    } finally {
      setLoading(false);
    }
  }, [scope, statusFilter]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Workflow Tasks & Assignments
          </h1>
          <p className="text-sm text-slate-500">
            Execute drafting and data-collection assignments driven by published workflows.
          </p>
        </div>
        <PermissionGate permission="tasks:manage">
          <Button variant="outline" onClick={handleCheckOverdue}>
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Check Overdue
          </Button>
        </PermissionGate>
      </div>

      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(
            [
              { key: 'mine', label: 'Assigned to Me' },
              { key: 'team', label: 'Team Tasks' },
              { key: 'all', label: 'All Organization Tasks' },
            ] as const
          ).map((s) => (
            <button
              key={s.key}
              onClick={() => setScope(s.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                scope === s.key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="">All Statuses</option>
          {Object.keys(TASK_STATUS_STYLE).map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="No tasks in this view"
          description="Tasks appear automatically when contract requests enter drafting workflows."
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((t) => (
            <Card key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                  <Badge className={TASK_STATUS_STYLE[t.status]}>{t.status}</Badge>
                  {t.stepInstance?.step && (
                    <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200">
                      {t.stepInstance.step.stepType}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-600">{t.description}</p>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                  <span>
                    Assignee:{' '}
                    <strong className="text-slate-700">
                      {t.assignedUser
                        ? `${t.assignedUser.firstName} ${t.assignedUser.lastName}`
                        : 'Unassigned'}
                    </strong>
                  </span>
                  <span>Due: {formatDate(t.dueDate)}</span>
                  {t.contract && (
                    <Link
                      to={`/contracts/${t.contract.id}`}
                      className="font-mono text-indigo-600 hover:underline"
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
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
                      <Button size="sm" variant="ghost" onClick={() => openReassign(t)}>
                        <UserPlus className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </PermissionGate>
              </div>
            </Card>
          ))}
        </div>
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
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
