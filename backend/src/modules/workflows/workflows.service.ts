import { Prisma, WorkflowStepType } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class WorkflowsService {
  async list(organizationId: string) {
    return prisma.workflowDefinition.findMany({
      where: { organizationId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            steps: { orderBy: { displayOrder: 'asc' } },
            transitions: { include: { conditions: true } },
          },
        },
        _count: { select: { defaultForTypes: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getById(organizationId: string, workflowId: string) {
    const wf = await prisma.workflowDefinition.findFirst({
      where: { id: workflowId, organizationId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            steps: { orderBy: { displayOrder: 'asc' } },
            transitions: {
              include: {
                sourceStep: { select: { id: true, stepKey: true, name: true } },
                targetStep: { select: { id: true, stepKey: true, name: true } },
                conditions: true,
              },
              orderBy: { priority: 'asc' },
            },
          },
        },
      },
    });
    if (!wf) throw AppError.notFound('Workflow definition not found');
    return wf;
  }

  async create(organizationId: string, actorId: string, input: any) {
    const defaultSteps = input.steps?.length
      ? input.steps
      : [
          {
            stepKey: 'start_1',
            name: 'Start Intake',
            stepType: 'START' as WorkflowStepType,
            assignmentType: 'REQUESTER',
            positionX: 80,
            positionY: 160,
            displayOrder: 0,
          },
          {
            stepKey: 'draft_1',
            name: 'Contract Drafting Task',
            stepType: 'DRAFTING_TASK' as WorkflowStepType,
            instructions: 'Populate template variables, insert approved clauses, and generate draft.',
            assignmentType: 'CONTRACT_OWNER',
            dueDays: 5,
            positionX: 340,
            positionY: 160,
            displayOrder: 1,
          },
          {
            stepKey: 'end_1',
            name: 'Drafting Complete',
            stepType: 'END' as WorkflowStepType,
            assignmentType: 'CONTRACT_OWNER',
            positionX: 620,
            positionY: 160,
            displayOrder: 2,
          },
        ];

    const defaultTransitions = input.transitions?.length
      ? input.transitions
      : [
          { sourceStepKey: 'start_1', targetStepKey: 'draft_1', label: 'Start Drafting', priority: 0 },
          { sourceStepKey: 'draft_1', targetStepKey: 'end_1', label: 'Complete', priority: 0 },
        ];

    return prisma.$transaction(async (tx) => {
      const wf = await tx.workflowDefinition.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.toUpperCase().trim(),
          description: input.description,
          createdById: actorId,
        },
      });

      const version = await tx.workflowVersion.create({
        data: {
          workflowId: wf.id,
          versionNumber: 1,
          status: 'DRAFT',
        },
      });

      await this.syncVersionGraph(tx, version.id, defaultSteps, defaultTransitions);

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'WORKFLOW_CREATED',
          entityType: 'WorkflowDefinition',
          entityId: wf.id,
          metadata: { name: wf.name, code: wf.code },
        },
        tx
      );

      return tx.workflowDefinition.findUniqueOrThrow({
        where: { id: wf.id },
        include: {
          versions: {
            include: {
              steps: { orderBy: { displayOrder: 'asc' } },
              transitions: { include: { conditions: true, sourceStep: true, targetStep: true } },
            },
          },
        },
      });
    });
  }

  private async syncVersionGraph(
    tx: Prisma.TransactionClient,
    versionId: string,
    steps: Array<any>,
    transitions: Array<any>
  ) {
    await tx.workflowTransition.deleteMany({ where: { workflowVersionId: versionId } });
    await tx.workflowStep.deleteMany({ where: { workflowVersionId: versionId } });

    const stepIdByKey = new Map<string, string>();
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const created = await tx.workflowStep.create({
        data: {
          workflowVersionId: versionId,
          stepKey: s.stepKey,
          name: s.name,
          stepType: s.stepType,
          instructions: s.instructions ?? null,
          assignmentType: s.assignmentType || 'CONTRACT_OWNER',
          assignmentConfig: (s.assignmentConfig ?? {}) as Prisma.InputJsonValue,
          dueDays: s.dueDays ?? null,
          config: (s.config ?? {}) as Prisma.InputJsonValue,
          positionX: s.positionX ?? i * 240,
          positionY: s.positionY ?? 140,
          displayOrder: s.displayOrder ?? i,
        },
      });
      stepIdByKey.set(s.stepKey, created.id);
    }

    for (let i = 0; i < transitions.length; i++) {
      const tr = transitions[i];
      const sourceId = stepIdByKey.get(tr.sourceStepKey);
      const targetId = stepIdByKey.get(tr.targetStepKey);
      if (!sourceId || !targetId) {
        throw AppError.badRequest(
          `Invalid workflow connection: ${tr.sourceStepKey} -> ${tr.targetStepKey}`
        );
      }
      const createdTr = await tx.workflowTransition.create({
        data: {
          workflowVersionId: versionId,
          sourceStepId: sourceId,
          targetStepId: targetId,
          label: tr.label ?? null,
          priority: tr.priority ?? i,
        },
      });
      if (tr.conditionRule) {
        await tx.workflowCondition.create({
          data: {
            transitionId: createdTr.id,
            ruleJson: tr.conditionRule as Prisma.InputJsonValue,
          },
        });
      }
    }
  }

  async updateDraftVersion(
    organizationId: string,
    workflowId: string,
    versionId: string,
    actorId: string,
    input: any
  ) {
    const wf = await prisma.workflowDefinition.findFirst({
      where: { id: workflowId, organizationId },
    });
    if (!wf) throw AppError.notFound('Workflow not found');

    const version = await prisma.workflowVersion.findFirst({
      where: { id: versionId, workflowId },
    });
    if (!version) throw AppError.notFound('Workflow version not found');
    if (version.status !== 'DRAFT') {
      throw AppError.badRequest(
        'Published or archived workflow versions are immutable. Create a new draft version.',
        'WORKFLOW_VERSION_IMMUTABLE'
      );
    }

    return prisma.$transaction(async (tx) => {
      if (input.name !== undefined || input.description !== undefined) {
        await tx.workflowDefinition.update({
          where: { id: workflowId },
          data: {
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
          },
        });
      }

      await tx.workflowVersion.update({
        where: { id: versionId },
        data: { viewport: (input.viewport ?? {}) as Prisma.InputJsonValue },
      });

      await this.syncVersionGraph(tx, versionId, input.steps || [], input.transitions || []);

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'WORKFLOW_UPDATED',
          entityType: 'WorkflowDefinition',
          entityId: workflowId,
          metadata: {
            versionId,
            stepCount: input.steps?.length || 0,
            transitionCount: input.transitions?.length || 0,
          },
        },
        tx
      );

      return tx.workflowDefinition.findUniqueOrThrow({
        where: { id: workflowId },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            include: {
              steps: { orderBy: { displayOrder: 'asc' } },
              transitions: {
                include: { sourceStep: true, targetStep: true, conditions: true },
                orderBy: { priority: 'asc' },
              },
            },
          },
        },
      });
    });
  }

  async validateVersionGraph(organizationId: string, workflowId: string, versionId: string) {
    const wf = await prisma.workflowDefinition.findFirst({
      where: { id: workflowId, organizationId },
    });
    if (!wf) throw AppError.notFound('Workflow not found');

    const version = await prisma.workflowVersion.findFirst({
      where: { id: versionId, workflowId },
      include: {
        steps: true,
        transitions: { include: { conditions: true } },
      },
    });
    if (!version) throw AppError.notFound('Workflow version not found');

    const errors: string[] = [];
    const startSteps = version.steps.filter((s) => s.stepType === 'START');
    const endSteps = version.steps.filter((s) => s.stepType === 'END');

    if (startSteps.length !== 1) {
      errors.push('Workflow must contain exactly one START step.');
    }
    if (endSteps.length < 1) {
      errors.push('Workflow must contain at least one END step.');
    }

    const outgoing = new Map<string, string[]>();
    for (const tr of version.transitions) {
      if (tr.sourceStepId === tr.targetStepId) {
        errors.push('Self-loop transitions are not allowed.');
      }
      const arr = outgoing.get(tr.sourceStepId) || [];
      arr.push(tr.targetStepId);
      outgoing.set(tr.sourceStepId, arr);
    }

    for (const step of version.steps) {
      const outs = outgoing.get(step.id) || [];
      if (step.stepType !== 'END' && outs.length === 0) {
        errors.push(`Step "${step.name}" (${step.stepKey}) has no outgoing transition.`);
      }
      if (step.stepType === 'CONDITIONAL_BRANCH' && outs.length < 2) {
        errors.push(`Conditional branch "${step.name}" should have at least 2 outgoing branches.`);
      }
    }

    // BFS reachability from START
    if (startSteps.length === 1) {
      const visited = new Set<string>();
      const queue = [startSteps[0].id];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        if (visited.has(cur)) continue;
        visited.add(cur);
        for (const next of outgoing.get(cur) || []) {
          if (!visited.has(next)) queue.push(next);
        }
      }

      for (const step of version.steps) {
        if (!visited.has(step.id)) {
          errors.push(`Step "${step.name}" (${step.stepKey}) is unreachable from START.`);
        }
      }
      if (!endSteps.some((e) => visited.has(e.id))) {
        errors.push('No END step is reachable from START.');
      }
    }

    return { valid: errors.length === 0, errors };
  }

  async publishVersion(
    organizationId: string,
    workflowId: string,
    versionId: string,
    actorId: string
  ) {
    const validation = await this.validateVersionGraph(organizationId, workflowId, versionId);
    if (!validation.valid) {
      throw AppError.badRequest(
        `Workflow validation failed: ${validation.errors.join(' ')}`,
        'INVALID_WORKFLOW_GRAPH',
        validation.errors
      );
    }

    return prisma.$transaction(async (tx) => {
      await tx.workflowVersion.updateMany({
        where: { workflowId, status: 'PUBLISHED' },
        data: { status: 'ARCHIVED' },
      });

      const published = await tx.workflowVersion.update({
        where: { id: versionId },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
      });

      await tx.workflowDefinition.update({
        where: { id: workflowId },
        data: { currentVersionId: published.id, isActive: true },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'WORKFLOW_PUBLISHED',
          entityType: 'WorkflowDefinition',
          entityId: workflowId,
          metadata: { versionId, versionNumber: published.versionNumber },
        },
        tx
      );

      return published;
    });
  }

  async cloneToDraft(
    organizationId: string,
    workflowId: string,
    actorId: string,
    sourceVersionId?: string
  ) {
    const wf = await this.getById(organizationId, workflowId);
    const existingDraft = wf.versions.find((v) => v.status === 'DRAFT');
    if (existingDraft) return existingDraft;

    const source =
      (sourceVersionId ? wf.versions.find((v) => v.id === sourceVersionId) : null) ||
      wf.versions[0];
    if (!source) throw AppError.badRequest('No source version found');

    const nextNum = (wf.versions[0]?.versionNumber ?? 0) + 1;

    return prisma.$transaction(async (tx) => {
      const created = await tx.workflowVersion.create({
        data: {
          workflowId,
          versionNumber: nextNum,
          status: 'DRAFT',
          viewport: source.viewport as Prisma.InputJsonValue,
        },
      });

      const stepsPayload = source.steps.map((s) => ({
        stepKey: s.stepKey,
        name: s.name,
        stepType: s.stepType,
        instructions: s.instructions,
        assignmentType: s.assignmentType,
        assignmentConfig: s.assignmentConfig,
        dueDays: s.dueDays,
        config: s.config,
        positionX: s.positionX,
        positionY: s.positionY,
        displayOrder: s.displayOrder,
      }));

      const transitionsPayload = source.transitions.map((t) => ({
        sourceStepKey: t.sourceStep.stepKey,
        targetStepKey: t.targetStep.stepKey,
        label: t.label,
        priority: t.priority,
        conditionRule: t.conditions[0]?.ruleJson || null,
      }));

      await this.syncVersionGraph(tx, created.id, stepsPayload, transitionsPayload);

      return tx.workflowVersion.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          steps: { orderBy: { displayOrder: 'asc' } },
          transitions: { include: { sourceStep: true, targetStep: true, conditions: true } },
        },
      });
    });
  }

  async duplicate(organizationId: string, workflowId: string, actorId: string) {
    const source = await this.getById(organizationId, workflowId);
    const latest = source.versions[0];
    return this.create(organizationId, actorId, {
      name: `${source.name} (Copy)`,
      code: `${source.code}_COPY_${Date.now().toString().slice(-4)}`,
      description: source.description,
      steps: latest?.steps || [],
      transitions: (latest?.transitions || []).map((t) => ({
        sourceStepKey: t.sourceStep.stepKey,
        targetStepKey: t.targetStep.stepKey,
        label: t.label,
        priority: t.priority,
        conditionRule: t.conditions[0]?.ruleJson || null,
      })),
    });
  }

  async setActive(organizationId: string, workflowId: string, isActive: boolean) {
    const wf = await prisma.workflowDefinition.findFirst({
      where: { id: workflowId, organizationId },
    });
    if (!wf) throw AppError.notFound('Workflow not found');
    return prisma.workflowDefinition.update({
      where: { id: workflowId },
      data: { isActive },
    });
  }
}

export const workflowsService = new WorkflowsService();
