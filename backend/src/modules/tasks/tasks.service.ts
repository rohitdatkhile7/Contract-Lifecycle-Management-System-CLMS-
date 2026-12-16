import { Prisma, TaskStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';
import { notificationsService } from '../notifications/notifications.service';
import { workflowEngineService } from '../workflows/workflow-engine.service';

export class TasksService {
  async list(
    organizationId: string,
    actorId: string,
    query: { scope?: 'mine' | 'team' | 'all'; status?: TaskStatus; contractId?: string }
  ) {
    const scope = query.scope || 'mine';

    let teamUserIds: string[] = [];
    if (scope === 'team') {
      const actor = await prisma.user.findUnique({ where: { id: actorId } });
      if (actor?.departmentId) {
        const members = await prisma.user.findMany({
          where: { organizationId, departmentId: actor.departmentId },
          select: { id: true },
        });
        teamUserIds = members.map((m) => m.id);
      }
    }

    return prisma.task.findMany({
      where: {
        organizationId,
        ...(scope === 'mine' ? { assignedUserId: actorId } : {}),
        ...(scope === 'team' && teamUserIds.length > 0
          ? { assignedUserId: { in: teamUserIds } }
          : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.contractId ? { contractId: query.contractId } : {}),
      },
      include: {
        contract: { select: { id: true, contractNumber: true, title: true, status: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        stepInstance: {
          include: {
            step: { select: { id: true, stepKey: true, name: true, stepType: true } },
            workflowInstance: { select: { id: true, status: true } },
          },
        },
        history: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getById(organizationId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, organizationId },
      include: {
        contract: { include: { counterparty: true, department: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        stepInstance: {
          include: {
            step: true,
            workflowInstance: {
              include: { workflowVersion: { include: { workflow: true } } },
            },
          },
        },
        history: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!task) throw AppError.notFound('Task not found');
    return task;
  }

  async startTask(organizationId: string, taskId: string, actorId: string) {
    const task = await prisma.task.findFirst({ where: { id: taskId, organizationId } });
    if (!task) throw AppError.notFound('Task not found');
    if (task.status !== 'PENDING' && task.status !== 'OVERDUE') {
      throw AppError.badRequest(`Cannot start task in ${task.status} status`);
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: { status: 'IN_PROGRESS', startedAt: task.startedAt ?? new Date() },
      });
      await tx.taskHistory.create({
        data: { taskId, actorId, action: 'TASK_STARTED', details: {} },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'TASK_STARTED',
          entityType: 'Task',
          entityId: taskId,
          metadata: { title: task.title },
        },
        tx
      );
      return updated;
    });
  }

  async completeTask(
    organizationId: string,
    taskId: string,
    actorId: string,
    actorPermissions: Set<string>,
    input: { completionNote?: string; outputData: Record<string, unknown> }
  ) {
    const task = await prisma.task.findFirst({ where: { id: taskId, organizationId } });
    if (!task) throw AppError.notFound('Task not found');
    if (task.status === 'COMPLETED' || task.status === 'CANCELLED') {
      throw AppError.badRequest(`Task is already ${task.status}`);
    }

    if (
      task.assignedUserId &&
      task.assignedUserId !== actorId &&
      !actorPermissions.has('requests:manage') &&
      !actorPermissions.has('workflows:execute')
    ) {
      throw AppError.forbidden('Only the assigned user or workflow manager can complete this task');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const t = await tx.task.update({
        where: { id: taskId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          completionNote: input.completionNote,
        },
      });

      await tx.taskHistory.create({
        data: {
          taskId,
          actorId,
          action: 'TASK_COMPLETED',
          details: { completionNote: input.completionNote } as Prisma.InputJsonValue,
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'TASK_COMPLETED',
          entityType: 'Task',
          entityId: taskId,
          metadata: { title: task.title, contractId: task.contractId },
        },
        tx
      );

      return t;
    });

    if (task.stepInstanceId) {
      await workflowEngineService.advanceFromCompletedStepInstance(
        task.stepInstanceId,
        actorId,
        input.outputData
      );
    }

    return this.getById(organizationId, updated.id);
  }

  async reassignTask(
    organizationId: string,
    taskId: string,
    actorId: string,
    assignedUserId: string
  ) {
    const task = await prisma.task.findFirst({ where: { id: taskId, organizationId } });
    if (!task) throw AppError.notFound('Task not found');
    if (task.status === 'COMPLETED' || task.status === 'CANCELLED') {
      throw AppError.badRequest('Cannot reassign completed or cancelled task');
    }

    const targetUser = await prisma.user.findFirst({
      where: { id: assignedUserId, organizationId, isActive: true },
    });
    if (!targetUser) throw AppError.badRequest('Target user not found in organization');

    const updated = await prisma.$transaction(async (tx) => {
      const t = await tx.task.update({
        where: { id: taskId },
        data: { assignedUserId },
      });
      await tx.taskHistory.create({
        data: {
          taskId,
          actorId,
          action: 'TASK_REASSIGNED',
          details: { fromUserId: task.assignedUserId, toUserId: assignedUserId },
        },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'TASK_REASSIGNED',
          entityType: 'Task',
          entityId: taskId,
          metadata: { toUserId: assignedUserId },
        },
        tx
      );
      return t;
    });

    await notificationsService.notifyUser({
      organizationId,
      userId: assignedUserId,
      contractId: task.contractId ?? undefined,
      type: 'TASK_ASSIGNED',
      title: `Task Reassigned: ${task.title}`,
      message: `A workflow task "${task.title}" has been reassigned to you.`,
      metadata: { taskId },
    });

    return this.getById(organizationId, updated.id);
  }

  async markOverdueSweep(targetOrganizationId?: string): Promise<{ overdueCount: number }> {
    const now = new Date();
    const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // 1. Due soon alerts (within 24h)
    const dueSoonTasks = await prisma.task.findMany({
      where: {
        ...(targetOrganizationId ? { organizationId: targetOrganizationId } : {}),
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        dueDate: { gte: now, lte: soon },
        assignedUserId: { not: null },
      },
    });

    for (const t of dueSoonTasks) {
      if (!t.assignedUserId) continue;
      await notificationsService.notifyUser({
        organizationId: t.organizationId,
        userId: t.assignedUserId,
        contractId: t.contractId ?? undefined,
        type: 'TASK_DUE_SOON',
        title: `Task Due Soon: ${t.title}`,
        message: `Task "${t.title}" is due within 24 hours.`,
        dedupeKey: `task_due:${t.id}:${t.dueDate?.toISOString().slice(0, 10)}`,
      });
    }

    // 2. Overdue tasks
    const overdueTasks = await prisma.task.findMany({
      where: {
        ...(targetOrganizationId ? { organizationId: targetOrganizationId } : {}),
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        dueDate: { lt: now },
      },
    });

    for (const t of overdueTasks) {
      await prisma.$transaction(async (tx) => {
        await tx.task.update({ where: { id: t.id }, data: { status: 'OVERDUE' } });
        await tx.taskHistory.create({
          data: { taskId: t.id, action: 'TASK_MARKED_OVERDUE', details: {} },
        });
      });

      if (t.assignedUserId) {
        await notificationsService.notifyUser({
          organizationId: t.organizationId,
          userId: t.assignedUserId,
          contractId: t.contractId ?? undefined,
          type: 'TASK_OVERDUE',
          title: `Task Overdue: ${t.title}`,
          message: `Task "${t.title}" is past its due date and marked OVERDUE.`,
          dedupeKey: `task_overdue:${t.id}`,
        });
      }
    }

    return { overdueCount: overdueTasks.length };
  }
}

export const tasksService = new TasksService();
