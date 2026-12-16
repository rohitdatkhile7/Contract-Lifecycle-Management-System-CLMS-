import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { ContractPriority, ContractRequestStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { getStorageProvider } from '../../storage/storage.factory';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { auditLogService } from '../audit-logs/audit-logs.service';
import { formsService } from '../forms/forms.service';
import { notificationsService } from '../notifications/notifications.service';

type WorkflowStarterHook = (params: {
  organizationId: string;
  workflowId: string;
  contractId: string;
  requestId: string;
  actorId: string;
  contextData: Record<string, unknown>;
}) => Promise<void>;

let workflowStarterHook: WorkflowStarterHook | null = null;

export function registerRequestWorkflowStarter(hook: WorkflowStarterHook) {
  workflowStarterHook = hook;
}

export class RequestsService {
  async list(
    organizationId: string,
    actorId: string,
    actorPermissions: Set<string>,
    query: {
      page?: number;
      limit?: number;
      q?: string;
      status?: ContractRequestStatus;
      contractTypeId?: string;
      mine?: boolean;
    }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const canManageAll = actorPermissions.has('requests:manage');

    const where: Prisma.ContractRequestWhereInput = {
      organizationId,
      ...(!canManageAll || query.mine
        ? { OR: [{ requesterId: actorId }, { assignedOwnerId: actorId }] }
        : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.contractTypeId ? { contractTypeId: query.contractTypeId } : {}),
      ...(query.q
        ? {
            AND: [
              {
                OR: [
                  { title: { contains: query.q, mode: 'insensitive' } },
                  { requestNumber: { contains: query.q, mode: 'insensitive' } },
                  { description: { contains: query.q, mode: 'insensitive' } },
                ],
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.contractRequest.findMany({
        where,
        include: {
          contractType: { select: { id: true, name: true, code: true } },
          requester: { select: { id: true, firstName: true, lastName: true, email: true } },
          assignedOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
          contract: { select: { id: true, contractNumber: true, title: true, status: true } },
          _count: { select: { attachments: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.contractRequest.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(page, limit, total) };
  }

  async getById(
    organizationId: string,
    requestId: string,
    actorId: string,
    actorPermissions: Set<string>
  ) {
    const req = await prisma.contractRequest.findFirst({
      where: { id: requestId, organizationId },
      include: {
        contractType: {
          include: {
            defaultForm: {
              include: {
                versions: {
                  where: { status: 'PUBLISHED' },
                  include: { fields: { orderBy: { displayOrder: 'asc' } } },
                },
              },
            },
            defaultTemplate: { select: { id: true, name: true, code: true, currentVersionId: true } },
            defaultWorkflow: { select: { id: true, name: true, code: true, currentVersionId: true } },
          },
        },
        formVersion: {
          include: { fields: { orderBy: { displayOrder: 'asc' } } },
        },
        submission: true,
        requester: { select: { id: true, firstName: true, lastName: true, email: true } },
        assignedOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
        contract: {
          include: {
            counterparty: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
          },
        },
        attachments: { orderBy: { createdAt: 'desc' } },
        versions: { orderBy: { versionNumber: 'desc' } },
        workflowInstances: {
          include: {
            workflowVersion: {
              include: {
                workflow: { select: { id: true, name: true, code: true } },
                steps: true,
              },
            },
            stepInstances: { include: { step: true }, orderBy: { enteredAt: 'asc' } },
          },
          orderBy: { startedAt: 'desc' },
        },
      },
    });

    if (!req) throw AppError.notFound('Contract request not found');

    const canManageAll = actorPermissions.has('requests:manage');
    if (!canManageAll && req.requesterId !== actorId && req.assignedOwnerId !== actorId) {
      throw AppError.forbidden('You are not authorized to view this contract request');
    }

    const timeline = await prisma.auditLog.findMany({
      where: { organizationId, entityType: 'ContractRequest', entityId: requestId },
      include: { actor: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return { ...req, timeline };
  }

  async create(
    organizationId: string,
    actorId: string,
    actorPermissions: Set<string>,
    input: {
      title: string;
      description?: string;
      contractTypeId: string;
      formVersionId?: string;
      counterpartyId?: string | null;
      departmentId?: string | null;
      assignedOwnerId?: string | null;
      contractId?: string | null;
      priority: ContractPriority;
      estimatedValue?: number | null;
      currency: string;
      targetDate?: string | null;
      formValues: Record<string, unknown>;
      idempotencyKey?: string;
      submitImmediately: boolean;
    }
  ) {
    if (input.idempotencyKey) {
      const existingByKey = await prisma.contractRequest.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existingByKey && existingByKey.organizationId === organizationId) {
        return this.getById(organizationId, existingByKey.id, actorId, actorPermissions);
      }
    }

    const contractType = await prisma.contractType.findFirst({
      where: { id: input.contractTypeId, organizationId, isActive: true },
      include: { defaultForm: true },
    });
    if (!contractType) throw AppError.badRequest('Active contract type not found');

    // Enforce department/role restrictions on ContractType if configured
    const actor = await prisma.user.findUniqueOrThrow({
      where: { id: actorId },
      include: { userRoles: true },
    });

    const allowedDepts = Array.isArray(contractType.allowedDepartmentIds)
      ? (contractType.allowedDepartmentIds as string[])
      : [];
    if (allowedDepts.length > 0 && (!actor.departmentId || !allowedDepts.includes(actor.departmentId))) {
      throw AppError.forbidden('Your department is not permitted to request this contract type');
    }

    const allowedRoles = Array.isArray(contractType.allowedRoleIds)
      ? (contractType.allowedRoleIds as string[])
      : [];
    if (
      allowedRoles.length > 0 &&
      !actor.userRoles.some((ur) => allowedRoles.includes(ur.roleId))
    ) {
      throw AppError.forbidden('Your role is not permitted to request this contract type');
    }

    let resolvedFormVersionId = input.formVersionId || contractType.defaultForm?.currentVersionId || null;
    if (resolvedFormVersionId) {
      const fv = await prisma.requestFormVersion.findFirst({
        where: { id: resolvedFormVersionId, form: { organizationId } },
      });
      if (!fv) throw AppError.badRequest('Invalid intake form version for organization');
      resolvedFormVersionId = fv.id;
    }

    const reqNumber = `REQ-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}-${Date.now().toString().slice(-3)}`;

    const created = await prisma.$transaction(async (tx) => {
      const req = await tx.contractRequest.create({
        data: {
          organizationId,
          requestNumber: reqNumber,
          title: input.title.trim(),
          description: input.description,
          contractTypeId: contractType.id,
          formVersionId: resolvedFormVersionId,
          counterpartyId: input.counterpartyId ?? null,
          departmentId: input.departmentId ?? actor.departmentId ?? null,
          requesterId: actorId,
          assignedOwnerId: input.assignedOwnerId ?? null,
          contractId: input.contractId ?? null,
          status: 'DRAFT',
          priority: input.priority,
          estimatedValue:
            input.estimatedValue !== undefined && input.estimatedValue !== null
              ? new Prisma.Decimal(input.estimatedValue)
              : null,
          currency: input.currency.toUpperCase(),
          targetDate: input.targetDate ? new Date(input.targetDate) : null,
          idempotencyKey: input.idempotencyKey || null,
        },
      });

      if (resolvedFormVersionId) {
        await tx.requestFormSubmission.create({
          data: {
            requestId: req.id,
            formVersionId: resolvedFormVersionId,
            values: input.formValues as Prisma.InputJsonValue,
          },
        });
      }

      await tx.contractRequestVersion.create({
        data: {
          requestId: req.id,
          versionNumber: 1,
          snapshot: {
            title: req.title,
            status: req.status,
            formValues: input.formValues,
          } as Prisma.InputJsonValue,
          changedById: actorId,
          changeNote: 'Initial draft created',
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'REQUEST_CREATED',
          entityType: 'ContractRequest',
          entityId: req.id,
          metadata: { requestNumber: req.requestNumber, title: req.title },
        },
        tx
      );

      return req;
    });

    if (input.submitImmediately) {
      return this.submit(organizationId, created.id, actorId, actorPermissions, {
        formValues: input.formValues,
        idempotencyKey: input.idempotencyKey,
      });
    }

    return this.getById(organizationId, created.id, actorId, actorPermissions);
  }

  async updateDraft(
    organizationId: string,
    requestId: string,
    actorId: string,
    actorPermissions: Set<string>,
    input: {
      title?: string;
      description?: string | null;
      counterpartyId?: string | null;
      departmentId?: string | null;
      assignedOwnerId?: string | null;
      priority?: ContractPriority;
      estimatedValue?: number | null;
      currency?: string;
      targetDate?: string | null;
      formValues?: Record<string, unknown>;
    }
  ) {
    const existing = await prisma.contractRequest.findFirst({
      where: { id: requestId, organizationId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!existing) throw AppError.notFound('Request not found');
    if (existing.status !== 'DRAFT') {
      throw AppError.badRequest('Only draft requests can be edited directly');
    }
    if (existing.requesterId !== actorId && !actorPermissions.has('requests:manage')) {
      throw AppError.forbidden('Only requester or request manager can edit this draft');
    }

    const nextVer = (existing.versions[0]?.versionNumber ?? 0) + 1;

    await prisma.$transaction(async (tx) => {
      const updated = await tx.contractRequest.update({
        where: { id: requestId },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.counterpartyId !== undefined ? { counterpartyId: input.counterpartyId } : {}),
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
          ...(input.assignedOwnerId !== undefined ? { assignedOwnerId: input.assignedOwnerId } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.estimatedValue !== undefined
            ? {
                estimatedValue:
                  input.estimatedValue !== null ? new Prisma.Decimal(input.estimatedValue) : null,
              }
            : {}),
          ...(input.currency !== undefined ? { currency: input.currency.toUpperCase() } : {}),
          ...(input.targetDate !== undefined
            ? { targetDate: input.targetDate ? new Date(input.targetDate) : null }
            : {}),
        },
      });

      if (input.formValues && existing.formVersionId) {
        await tx.requestFormSubmission.upsert({
          where: { requestId },
          create: {
            requestId,
            formVersionId: existing.formVersionId,
            values: input.formValues as Prisma.InputJsonValue,
          },
          update: { values: input.formValues as Prisma.InputJsonValue },
        });
      }

      await tx.contractRequestVersion.create({
        data: {
          requestId,
          versionNumber: nextVer,
          snapshot: {
            title: updated.title,
            status: updated.status,
            formValues: input.formValues ?? {},
          } as Prisma.InputJsonValue,
          changedById: actorId,
          changeNote: 'Draft updated',
        },
      });
    });

    return this.getById(organizationId, requestId, actorId, actorPermissions);
  }

  async submit(
    organizationId: string,
    requestId: string,
    actorId: string,
    actorPermissions: Set<string>,
    input?: { idempotencyKey?: string; formValues?: Record<string, unknown> }
  ) {
    const existing = await prisma.contractRequest.findFirst({
      where: { id: requestId, organizationId },
      include: {
        contractType: true,
        submission: true,
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    if (!existing) throw AppError.notFound('Contract request not found');

    // Idempotent duplicate submit guard
    if (
      existing.status !== 'DRAFT' &&
      input?.idempotencyKey &&
      existing.idempotencyKey === input.idempotencyKey
    ) {
      return this.getById(organizationId, requestId, actorId, actorPermissions);
    }

    if (existing.status !== 'DRAFT') {
      throw AppError.conflict(
        `Request has already been ${existing.status.toLowerCase()}; duplicate submissions are blocked.`,
        'DUPLICATE_SUBMISSION'
      );
    }

    if (existing.requesterId !== actorId && !actorPermissions.has('requests:manage')) {
      throw AppError.forbidden('You cannot submit this request');
    }

    const mergedFormValues = {
      ...((existing.submission?.values as Record<string, unknown>) || {}),
      ...(input?.formValues || {}),
    };

    // Validate dynamic form submission if a form version is attached
    if (existing.formVersionId) {
      const evalRes = await formsService.evaluateSubmission(
        existing.formVersionId,
        mergedFormValues,
        true
      );
      if (!evalRes.valid) {
        throw AppError.badRequest(
          'Intake form validation failed',
          'FORM_VALIDATION_FAILED',
          evalRes.errors
        );
      }
    }

    // Resolve department, counterparty, owner for the repository contract
    let counterpartyId = existing.counterpartyId || (mergedFormValues.counterparty_id as string | undefined);
    if (!counterpartyId) {
      const fallbackCp = await prisma.counterparty.findFirst({
        where: { organizationId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
      });
      if (!fallbackCp) {
        throw AppError.badRequest('A counterparty is required before submitting a contract request');
      }
      counterpartyId = fallbackCp.id;
    }

    let departmentId = existing.departmentId || (mergedFormValues.department_id as string | undefined);
    if (!departmentId) {
      const requester = await prisma.user.findUnique({ where: { id: existing.requesterId } });
      const fallbackDept = requester?.departmentId
        ? { id: requester.departmentId }
        : await prisma.department.findFirst({ where: { organizationId, deletedAt: null } });
      if (!fallbackDept) throw AppError.badRequest('Department is required');
      departmentId = fallbackDept.id;
    }

    const assignedOwnerId = existing.assignedOwnerId || actorId;

    const { updatedRequest, contract } = await prisma.$transaction(async (tx) => {
      if (existing.formVersionId) {
        await tx.requestFormSubmission.upsert({
          where: { requestId },
          create: {
            requestId,
            formVersionId: existing.formVersionId,
            values: mergedFormValues as Prisma.InputJsonValue,
            submittedAt: new Date(),
          },
          update: {
            values: mergedFormValues as Prisma.InputJsonValue,
            submittedAt: new Date(),
          },
        });
      }

      let linkedContractId = existing.contractId;
      let contractRecord;

      if (!linkedContractId) {
        const settings = await tx.organizationSettings.upsert({
          where: { organizationId },
          update: { nextContractSequence: { increment: 1 } },
          create: { organizationId, nextContractSequence: 2 },
        });
        const seqNum = settings.nextContractSequence - 1;
        const contractNumber = `${settings.contractNumberPrefix}-${new Date().getFullYear()}-${String(seqNum).padStart(4, '0')}`;

        contractRecord = await tx.contract.create({
          data: {
            organizationId,
            contractNumber,
            title: existing.title,
            description: existing.description,
            contractTypeId: existing.contractTypeId,
            departmentId: departmentId!,
            counterpartyId: counterpartyId!,
            ownerId: assignedOwnerId,
            createdById: existing.requesterId,
            status: 'DRAFT',
            priority: existing.priority,
            confidentiality: 'CONFIDENTIAL',
            contractValue: existing.estimatedValue,
            currency: existing.currency,
            expirationDate: existing.targetDate,
          },
        });
        linkedContractId = contractRecord.id;
      } else {
        contractRecord = await tx.contract.findUniqueOrThrow({ where: { id: linkedContractId } });
      }

      const nextStatus: ContractRequestStatus = existing.contractType.defaultWorkflowId
        ? 'PROCESSING'
        : 'ASSIGNED';

      const req = await tx.contractRequest.update({
        where: { id: requestId },
        data: {
          status: nextStatus,
          contractId: linkedContractId,
          counterpartyId,
          departmentId,
          assignedOwnerId,
          submittedAt: new Date(),
          ...(input?.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
        },
      });

      const nextVer = (existing.versions[0]?.versionNumber ?? 0) + 1;
      await tx.contractRequestVersion.create({
        data: {
          requestId,
          versionNumber: nextVer,
          snapshot: {
            title: req.title,
            status: req.status,
            contractId: linkedContractId,
            formValues: mergedFormValues,
          } as Prisma.InputJsonValue,
          changedById: actorId,
          changeNote: 'Request submitted and linked to contract repository',
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'REQUEST_SUBMITTED',
          entityType: 'ContractRequest',
          entityId: requestId,
          metadata: {
            requestNumber: req.requestNumber,
            contractId: linkedContractId,
            contractNumber: contractRecord.contractNumber,
          },
        },
        tx
      );

      return { updatedRequest: req, contract: contractRecord };
    });

    await notificationsService.notifyUser({
      organizationId,
      userId: assignedOwnerId,
      contractId: contract.id,
      type: 'REQUEST_SUBMITTED',
      title: 'New Contract Request Assigned',
      message: `Request ${updatedRequest.requestNumber} ("${updatedRequest.title}") has been submitted and assigned to you.`,
      metadata: { requestId, contractId: contract.id },
    });

    // Launch configured drafting workflow if present
    if (existing.contractType.defaultWorkflowId && workflowStarterHook) {
      await workflowStarterHook({
        organizationId,
        workflowId: existing.contractType.defaultWorkflowId,
        contractId: contract.id,
        requestId,
        actorId,
        contextData: {
          ...mergedFormValues,
          contract_type: existing.contractType.code,
          contract_value: Number(existing.estimatedValue || 0),
          department_id: departmentId,
          requester_id: existing.requesterId,
        },
      });
    }

    return this.getById(organizationId, requestId, actorId, actorPermissions);
  }

  async cancel(
    organizationId: string,
    requestId: string,
    actorId: string,
    actorPermissions: Set<string>
  ) {
    const existing = await prisma.contractRequest.findFirst({
      where: { id: requestId, organizationId },
    });
    if (!existing) throw AppError.notFound('Request not found');
    if (existing.requesterId !== actorId && !actorPermissions.has('requests:manage')) {
      throw AppError.forbidden('Not authorized to cancel this request');
    }
    if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(existing.status)) {
      throw AppError.badRequest(`Cannot cancel request in ${existing.status} status`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.contractRequest.update({
        where: { id: requestId },
        data: { status: 'CANCELLED' },
      });

      // Cancel running workflow instances associated with this request
      await tx.workflowInstance.updateMany({
        where: { requestId, status: { in: ['RUNNING', 'WAITING_TASK'] } },
        data: { status: 'CANCELLED', completedAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'REQUEST_CANCELLED',
          entityType: 'ContractRequest',
          entityId: requestId,
          metadata: { requestNumber: existing.requestNumber },
        },
        tx
      );
    });

    return this.getById(organizationId, requestId, actorId, actorPermissions);
  }

  async reject(
    organizationId: string,
    requestId: string,
    actorId: string,
    reason: string
  ) {
    const existing = await prisma.contractRequest.findFirst({
      where: { id: requestId, organizationId },
    });
    if (!existing) throw AppError.notFound('Request not found');
    if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(existing.status)) {
      throw AppError.badRequest(`Cannot reject request in ${existing.status} status`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.contractRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED', rejectionReason: reason },
      });

      await tx.workflowInstance.updateMany({
        where: { requestId, status: { in: ['RUNNING', 'WAITING_TASK'] } },
        data: { status: 'CANCELLED', completedAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'REQUEST_REJECTED',
          entityType: 'ContractRequest',
          entityId: requestId,
          metadata: { requestNumber: existing.requestNumber, reason },
        },
        tx
      );
    });

    await notificationsService.notifyUser({
      organizationId,
      userId: existing.requesterId,
      contractId: existing.contractId ?? undefined,
      type: 'SYSTEM',
      title: 'Contract Request Rejected',
      message: `Your request ${existing.requestNumber} was rejected: ${reason}`,
    });
  }

  async addAttachment(
    organizationId: string,
    requestId: string,
    actorId: string,
    file: Express.Multer.File
  ) {
    const existing = await prisma.contractRequest.findFirst({
      where: { id: requestId, organizationId },
    });
    if (!existing) throw AppError.notFound('Request not found');

    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `orgs/${organizationId}/requests/${requestId}/${uuidv4()}_${safeName}`;
    const storage = getStorageProvider();
    const stored = await storage.putObject({
      key,
      body: file.buffer,
      contentType: file.mimetype,
    });

    return prisma.contractRequestAttachment.create({
      data: {
        organizationId,
        requestId,
        fileName: safeName,
        mimeType: file.mimetype,
        fileSize: stored.size,
        storageProvider: stored.provider,
        storageKey: stored.key,
        uploadedById: actorId,
      },
    });
  }

  async downloadAttachment(organizationId: string, requestId: string, attachmentId: string) {
    const att = await prisma.contractRequestAttachment.findFirst({
      where: { id: attachmentId, requestId, organizationId },
    });
    if (!att) throw AppError.notFound('Attachment not found');
    const stream = await getStorageProvider().getObjectStream(att.storageKey);
    return { stream, att };
  }
}

export const requestsService = new RequestsService();
