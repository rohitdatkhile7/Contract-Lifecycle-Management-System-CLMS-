import {
  Prisma,
  WorkflowAssignmentType,
  WorkflowInstanceStatus,
  WorkflowStep,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { evaluateRule, RuleNode } from '../../utils/rule-evaluator';
import { auditLogService } from '../audit-logs/audit-logs.service';
import { notificationsService } from '../notifications/notifications.service';

export class WorkflowEngineService {
  private async resolveAssignee(
    organizationId: string,
    step: WorkflowStep,
    context: { contractId?: string | null; requestId?: string | null; startedById: string }
  ): Promise<{ userId: string | null; roleId: string | null; deptId: string | null }> {
    const cfg = (step.assignmentConfig || {}) as Record<string, any>;

    let contractOwnerId: string | null = null;
    let requesterId: string | null = null;
    let deptId: string | null = cfg.departmentId || null;

    if (context.contractId) {
      const c = await prisma.contract.findUnique({
        where: { id: context.contractId },
        select: { ownerId: true, departmentId: true },
      });
      contractOwnerId = c?.ownerId ?? null;
      if (!deptId) deptId = c?.departmentId ?? null;
    }

    if (context.requestId) {
      const r = await prisma.contractRequest.findUnique({
        where: { id: context.requestId },
        select: { requesterId: true, assignedOwnerId: true, departmentId: true },
      });
      requesterId = r?.requesterId ?? null;
      if (!contractOwnerId) contractOwnerId = r?.assignedOwnerId ?? null;
      if (!deptId) deptId = r?.departmentId ?? null;
    }

    const type: WorkflowAssignmentType = step.assignmentType;
    if (type === 'SPECIFIC_USER' && cfg.userId) {
      return { userId: String(cfg.userId), roleId: null, deptId };
    }
    if (type === 'REQUESTER') {
      return { userId: requesterId || context.startedById, roleId: null, deptId };
    }
    if (type === 'CONTRACT_OWNER') {
      return { userId: contractOwnerId || requesterId || context.startedById, roleId: null, deptId };
    }
    if (type === 'ROLE' && cfg.roleId) {
      const ur = await prisma.userRole.findFirst({
        where: { roleId: String(cfg.roleId), user: { organizationId, isActive: true } },
      });
      return { userId: ur?.userId ?? contractOwnerId ?? context.startedById, roleId: String(cfg.roleId), deptId };
    }
    if (type === 'DEPARTMENT' && deptId) {
      const u = await prisma.user.findFirst({
        where: { organizationId, departmentId: deptId, isActive: true },
      });
      return { userId: u?.id ?? contractOwnerId ?? context.startedById, roleId: null, deptId };
    }

    return { userId: contractOwnerId || context.startedById, roleId: null, deptId };
  }

  private async pickNextStep(
    workflowVersionId: string,
    currentStepId: string,
    contextData: Record<string, unknown>
  ): Promise<WorkflowStep | null> {
    const transitions = await prisma.workflowTransition.findMany({
      where: { workflowVersionId, sourceStepId: currentStepId },
      include: { conditions: true, targetStep: true },
      orderBy: { priority: 'asc' },
    });

    if (transitions.length === 0) return null;

    // Prefer transitions whose conditions evaluate to true; fallback to unconditioned transition
    for (const tr of transitions) {
      if (tr.conditions.length === 0) continue;
      const allOk = tr.conditions.every((c) =>
        evaluateRule(c.ruleJson as unknown as RuleNode, contextData)
      );
      if (allOk) return tr.targetStep;
    }

    const fallback = transitions.find((tr) => tr.conditions.length === 0);
    return fallback ? fallback.targetStep : transitions[0].targetStep;
  }

  async startInstance(params: {
    organizationId: string;
    workflowId: string;
    contractId?: string;
    requestId?: string;
    actorId: string;
    contextData?: Record<string, unknown>;
    idempotencyKey?: string;
  }) {
    const wf = await prisma.workflowDefinition.findFirst({
      where: { id: params.workflowId, organizationId: params.organizationId, isActive: true },
      include: {
        versions: {
          where: { status: 'PUBLISHED' },
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { steps: true },
        },
      },
    });
    if (!wf || wf.versions.length === 0) {
      throw AppError.badRequest('Workflow does not have an active published version');
    }

    const version = wf.versions[0];
    const startStep = version.steps.find((s) => s.stepType === 'START');
    if (!startStep) throw AppError.badRequest('Workflow has no START step');

    const idemKey =
      params.idempotencyKey ||
      `start:${version.id}:${params.requestId || 'noreq'}:${params.contractId || 'nocnt'}`;

    const existingEvent = await prisma.workflowEvent.findUnique({
      where: { idempotencyKey: idemKey },
    });
    if (existingEvent) {
      return this.getInstance(params.organizationId, existingEvent.workflowInstanceId);
    }

    const instance = await prisma.$transaction(async (tx) => {
      const created = await tx.workflowInstance.create({
        data: {
          organizationId: params.organizationId,
          workflowVersionId: version.id,
          contractId: params.contractId ?? null,
          requestId: params.requestId ?? null,
          currentStepId: startStep.id,
          status: 'RUNNING',
          contextData: (params.contextData ?? {}) as Prisma.InputJsonValue,
          startedById: params.actorId,
        },
      });

      await tx.workflowEvent.create({
        data: {
          workflowInstanceId: created.id,
          eventType: 'WORKFLOW_STARTED',
          idempotencyKey: idemKey,
          payload: { workflowId: wf.id, versionNumber: version.versionNumber } as Prisma.InputJsonValue,
        },
      });

      await auditLogService.record(
        {
          organizationId: params.organizationId,
          actorId: params.actorId,
          action: 'WORKFLOW_STARTED',
          entityType: 'WorkflowInstance',
          entityId: created.id,
          metadata: {
            workflowName: wf.name,
            versionNumber: version.versionNumber,
            contractId: params.contractId,
            requestId: params.requestId,
          },
        },
        tx
      );

      return created;
    });

    await this.executeFromStep(instance.id, startStep, params.actorId);
    return this.getInstance(params.organizationId, instance.id);
  }

  private async executeFromStep(
    instanceId: string,
    startingStep: WorkflowStep,
    actorId: string
  ): Promise<void> {
    let step: WorkflowStep | null = startingStep;
    let safety = 0;

    while (step && safety < 25) {
      safety += 1;

      const instance = await prisma.workflowInstance.findUniqueOrThrow({
        where: { id: instanceId },
      });
      if (instance.status === 'CANCELLED' || instance.status === 'FAILED') return;

      const ctx = (instance.contextData as Record<string, unknown>) || {};

      try {
        // Record entering this step
        const stepInstance = await prisma.workflowStepInstance.create({
          data: {
            workflowInstanceId: instanceId,
            stepId: step.id,
            status: 'ACTIVE',
          },
        });

        await prisma.workflowInstance.update({
          where: { id: instanceId },
          data: { currentStepId: step.id },
        });

        if (step.stepType === 'END') {
          await prisma.$transaction(async (tx) => {
            await tx.workflowStepInstance.update({
              where: { id: stepInstance.id },
              data: { status: 'COMPLETED', completedAt: new Date() },
            });
            await tx.workflowInstance.update({
              where: { id: instanceId },
              data: { status: 'COMPLETED', completedAt: new Date() },
            });
            if (instance.requestId) {
              await tx.contractRequest.update({
                where: { id: instance.requestId },
                data: { status: 'COMPLETED', completedAt: new Date() },
              });
            }
            await auditLogService.record(
              {
                organizationId: instance.organizationId,
                actorId,
                action: 'WORKFLOW_COMPLETED',
                entityType: 'WorkflowInstance',
                entityId: instanceId,
                metadata: { contractId: instance.contractId, requestId: instance.requestId },
              },
              tx
            );
          });

          await notificationsService.notifyUser({
            organizationId: instance.organizationId,
            userId: instance.startedById,
            contractId: instance.contractId ?? undefined,
            type: 'WORKFLOW_COMPLETED',
            title: 'Drafting Workflow Completed',
            message: `Workflow has reached its completion stage (${step.name}).`,
          });
          return;
        }

        // Interactive human task steps pause execution until completed
        if (
          step.stepType === 'DRAFTING_TASK' ||
          step.stepType === 'DATA_COLLECTION' ||
          step.stepType === 'MANUAL_REVIEW_PREP'
        ) {
          const assignee = await this.resolveAssignee(instance.organizationId, step, {
            contractId: instance.contractId,
            requestId: instance.requestId,
            startedById: instance.startedById,
          });

          const dueDate = step.dueDays
            ? new Date(Date.now() + step.dueDays * 24 * 60 * 60 * 1000)
            : null;

          const task = await prisma.$transaction(async (tx) => {
            await tx.workflowAssignment.create({
              data: {
                workflowInstanceId: instanceId,
                stepKey: step!.stepKey,
                assignedUserId: assignee.userId,
                assignedRoleId: assignee.roleId,
                assignedDeptId: assignee.deptId,
              },
            });

            const createdTask = await tx.task.create({
              data: {
                organizationId: instance.organizationId,
                title: step!.name,
                description: step!.instructions || `Complete workflow step: ${step!.name}`,
                contractId: instance.contractId,
                requestId: instance.requestId,
                stepInstanceId: stepInstance.id,
                assignedUserId: assignee.userId,
                assignedRoleId: assignee.roleId,
                createdById: actorId,
                priority: 'MEDIUM',
                status: 'PENDING',
                dueDate,
              },
            });

            await tx.taskHistory.create({
              data: {
                taskId: createdTask.id,
                actorId,
                action: 'TASK_CREATED',
                details: { stepKey: step!.stepKey, assignedUserId: assignee.userId } as Prisma.InputJsonValue,
              },
            });

            await tx.workflowInstance.update({
              where: { id: instanceId },
              data: { status: 'WAITING_TASK' },
            });

            if (instance.requestId && step!.stepType === 'DRAFTING_TASK') {
              await tx.contractRequest.update({
                where: { id: instance.requestId },
                data: {
                  status: 'IN_DRAFTING',
                  ...(assignee.userId ? { assignedOwnerId: assignee.userId } : {}),
                },
              });
            }

            await auditLogService.record(
              {
                organizationId: instance.organizationId,
                actorId,
                action: 'WORKFLOW_TASK_CREATED',
                entityType: 'Task',
                entityId: createdTask.id,
                metadata: {
                  workflowInstanceId: instanceId,
                  stepKey: step!.stepKey,
                  assignedUserId: assignee.userId,
                },
              },
              tx
            );

            return createdTask;
          });

          if (assignee.userId) {
            await notificationsService.notifyUser({
              organizationId: instance.organizationId,
              userId: assignee.userId,
              contractId: instance.contractId ?? undefined,
              type: step.stepType === 'DRAFTING_TASK' ? 'DRAFTING_STARTED' : 'TASK_ASSIGNED',
              title: `New Workflow Task: ${step.name}`,
              message: step.instructions || `You have been assigned "${step.name}".`,
              metadata: { taskId: task.id, workflowInstanceId: instanceId },
            });
          }
          return;
        }

        // Automatic steps: START, INTAKE_VALIDATION, ASSIGN_OWNER, DOCUMENT_GENERATION, CONDITIONAL_BRANCH, NOTIFICATION
        if (step.stepType === 'ASSIGN_OWNER') {
          const assignee = await this.resolveAssignee(instance.organizationId, step, {
            contractId: instance.contractId,
            requestId: instance.requestId,
            startedById: instance.startedById,
          });
          if (assignee.userId) {
            if (instance.contractId) {
              await prisma.contract.update({
                where: { id: instance.contractId },
                data: { ownerId: assignee.userId },
              });
            }
            if (instance.requestId) {
              await prisma.contractRequest.update({
                where: { id: instance.requestId },
                data: { assignedOwnerId: assignee.userId, status: 'ASSIGNED' },
              });
            }
          }
        }

        if (step.stepType === 'NOTIFICATION') {
          const assignee = await this.resolveAssignee(instance.organizationId, step, {
            contractId: instance.contractId,
            requestId: instance.requestId,
            startedById: instance.startedById,
          });
          if (assignee.userId) {
            await notificationsService.notifyUser({
              organizationId: instance.organizationId,
              userId: assignee.userId,
              contractId: instance.contractId ?? undefined,
              type: 'SYSTEM',
              title: step.name,
              message: step.instructions || `Workflow notification from step "${step.name}".`,
            });
          }
        }

        await prisma.workflowStepInstance.update({
          where: { id: stepInstance.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });

        await auditLogService.record({
          organizationId: instance.organizationId,
          actorId,
          action: 'WORKFLOW_STEP_EXECUTED',
          entityType: 'WorkflowInstance',
          entityId: instanceId,
          metadata: { stepKey: step.stepKey, stepType: step.stepType },
        });

        step = await this.pickNextStep(instance.workflowVersionId, step.id, ctx);
        if (!step) {
          await prisma.workflowInstance.update({
            where: { id: instanceId },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
          return;
        }
      } catch (err) {
        await prisma.workflowInstance.update({
          where: { id: instanceId },
          data: {
            status: 'FAILED',
            failureReason: err instanceof Error ? err.message : 'Step execution failed',
          },
        });
        throw err;
      }
    }
  }

  async advanceFromCompletedStepInstance(
    stepInstanceId: string,
    actorId: string,
    outputData?: Record<string, unknown>
  ) {
    const stepInst = await prisma.workflowStepInstance.findUnique({
      where: { id: stepInstanceId },
      include: {
        step: true,
        workflowInstance: true,
      },
    });
    if (!stepInst) return;

    const instance = stepInst.workflowInstance;
    if (instance.status === 'CANCELLED' || instance.status === 'COMPLETED') return;

    const idemKey = `step_complete:${stepInstanceId}`;
    const existingEvent = await prisma.workflowEvent.findUnique({
      where: { idempotencyKey: idemKey },
    });
    if (existingEvent) return;

    const mergedContext = {
      ...((instance.contextData as Record<string, unknown>) || {}),
      ...(outputData || {}),
    };

    await prisma.$transaction(async (tx) => {
      await tx.workflowStepInstance.update({
        where: { id: stepInstanceId },
        data: {
          status: 'COMPLETED',
          outputData: (outputData ?? {}) as Prisma.InputJsonValue,
          completedAt: new Date(),
        },
      });

      await tx.workflowInstance.update({
        where: { id: instance.id },
        data: {
          status: 'RUNNING',
          contextData: mergedContext as Prisma.InputJsonValue,
        },
      });

      await tx.workflowEvent.create({
        data: {
          workflowInstanceId: instance.id,
          eventType: 'STEP_COMPLETED',
          idempotencyKey: idemKey,
          payload: { stepKey: stepInst.step.stepKey } as Prisma.InputJsonValue,
        },
      });
    });

    const nextStep = await this.pickNextStep(
      instance.workflowVersionId,
      stepInst.stepId,
      mergedContext
    );

    if (nextStep) {
      await this.executeFromStep(instance.id, nextStep, actorId);
    } else {
      await prisma.workflowInstance.update({
        where: { id: instance.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    }
  }

  async listInstances(
    organizationId: string,
    query: { status?: WorkflowInstanceStatus; contractId?: string }
  ) {
    return prisma.workflowInstance.findMany({
      where: {
        organizationId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.contractId ? { contractId: query.contractId } : {}),
      },
      include: {
        workflowVersion: {
          include: {
            workflow: { select: { id: true, name: true, code: true } },
            steps: true,
          },
        },
        contract: { select: { id: true, contractNumber: true, title: true } },
        request: { select: { id: true, requestNumber: true, title: true } },
        stepInstances: { include: { step: true }, orderBy: { enteredAt: 'asc' } },
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });
  }

  async getInstance(organizationId: string, instanceId: string) {
    const inst = await prisma.workflowInstance.findFirst({
      where: { id: instanceId, organizationId },
      include: {
        workflowVersion: {
          include: {
            workflow: { select: { id: true, name: true, code: true } },
            steps: { orderBy: { displayOrder: 'asc' } },
            transitions: true,
          },
        },
        contract: { select: { id: true, contractNumber: true, title: true, status: true } },
        request: { select: { id: true, requestNumber: true, title: true, status: true } },
        stepInstances: {
          include: { step: true, tasks: true },
          orderBy: { enteredAt: 'asc' },
        },
        events: { orderBy: { createdAt: 'asc' } },
        assignments: { orderBy: { resolvedAt: 'asc' } },
      },
    });
    if (!inst) throw AppError.notFound('Workflow instance not found');
    return inst;
  }

  async retryInstance(organizationId: string, instanceId: string, actorId: string) {
    const inst = await prisma.workflowInstance.findFirst({
      where: { id: instanceId, organizationId },
    });
    if (!inst) throw AppError.notFound('Workflow instance not found');
    if (inst.status !== 'FAILED') {
      throw AppError.badRequest('Only FAILED workflow instances can be retried');
    }
    if (!inst.currentStepId) throw AppError.badRequest('No step to retry');

    const step = await prisma.workflowStep.findUniqueOrThrow({
      where: { id: inst.currentStepId },
    });

    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: 'RUNNING', failureReason: null },
    });

    await this.executeFromStep(instanceId, step, actorId);
    return this.getInstance(organizationId, instanceId);
  }

  async cancelInstance(organizationId: string, instanceId: string, actorId: string) {
    const inst = await prisma.workflowInstance.findFirst({
      where: { id: instanceId, organizationId },
    });
    if (!inst) throw AppError.notFound('Workflow instance not found');
    if (inst.status === 'COMPLETED' || inst.status === 'CANCELLED') {
      throw AppError.badRequest(`Workflow is already ${inst.status}`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.workflowInstance.update({
        where: { id: instanceId },
        data: { status: 'CANCELLED', completedAt: new Date() },
      });

      await tx.task.updateMany({
        where: {
          stepInstance: { workflowInstanceId: instanceId },
          status: { in: ['PENDING', 'IN_PROGRESS', 'OVERDUE'] },
        },
        data: { status: 'CANCELLED' },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'WORKFLOW_CANCELLED',
          entityType: 'WorkflowInstance',
          entityId: instanceId,
        },
        tx
      );
    });

    return this.getInstance(organizationId, instanceId);
  }
}

export const workflowEngineService = new WorkflowEngineService();
