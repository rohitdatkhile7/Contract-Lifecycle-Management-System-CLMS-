import {
  ConfidentialityLevel,
  ContractPriority,
  ContractStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../config/database';
import {
  isValidStatusTransition,
  requiredPermissionForStatus,
} from '../../constants/contract-status';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { auditLogService } from '../audit-logs/audit-logs.service';
import { notificationsService } from '../notifications/notifications.service';

export interface ContractSearchCriteria {
  page?: number;
  limit?: number;
  q?: string;
  departmentId?: string;
  contractTypeId?: string;
  status?: ContractStatus;
  ownerId?: string;
  counterpartyId?: string;
  priority?: ContractPriority;
  confidentiality?: ConfidentialityLevel;
  effectiveFrom?: string;
  effectiveTo?: string;
  expirationFrom?: string;
  expirationTo?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'contractValue' | 'expirationDate' | 'title' | 'contractNumber';
  sortOrder?: 'asc' | 'desc';
  includeArchived?: boolean;
}

function parseOptionalDate(val?: string | null): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw AppError.badRequest(`Invalid date value: ${val}`);
  }
  return d;
}

export class ContractsService {
  private buildWhereClause(
    organizationId: string,
    criteria: ContractSearchCriteria
  ): Prisma.ContractWhereInput {
    const where: Prisma.ContractWhereInput = {
      organizationId,
      deletedAt: null,
      ...(criteria.status
        ? { status: criteria.status }
        : criteria.includeArchived
          ? {}
          : { status: { not: 'ARCHIVED' } }),
      ...(criteria.departmentId ? { departmentId: criteria.departmentId } : {}),
      ...(criteria.contractTypeId ? { contractTypeId: criteria.contractTypeId } : {}),
      ...(criteria.ownerId ? { ownerId: criteria.ownerId } : {}),
      ...(criteria.counterpartyId ? { counterpartyId: criteria.counterpartyId } : {}),
      ...(criteria.priority ? { priority: criteria.priority } : {}),
      ...(criteria.confidentiality ? { confidentiality: criteria.confidentiality } : {}),
      ...(criteria.effectiveFrom || criteria.effectiveTo
        ? {
            effectiveDate: {
              ...(criteria.effectiveFrom ? { gte: new Date(criteria.effectiveFrom) } : {}),
              ...(criteria.effectiveTo ? { lte: new Date(criteria.effectiveTo) } : {}),
            },
          }
        : {}),
      ...(criteria.expirationFrom || criteria.expirationTo
        ? {
            expirationDate: {
              ...(criteria.expirationFrom ? { gte: new Date(criteria.expirationFrom) } : {}),
              ...(criteria.expirationTo ? { lte: new Date(criteria.expirationTo) } : {}),
            },
          }
        : {}),
      ...(criteria.q
        ? {
            OR: [
              { title: { contains: criteria.q, mode: 'insensitive' } },
              { contractNumber: { contains: criteria.q, mode: 'insensitive' } },
              { description: { contains: criteria.q, mode: 'insensitive' } },
              { counterparty: { name: { contains: criteria.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    return where;
  }

  async list(organizationId: string, criteria: ContractSearchCriteria) {
    const { page, limit, skip } = parsePagination(criteria.page, criteria.limit);
    const where = this.buildWhereClause(organizationId, criteria);

    const sortBy = criteria.sortBy || 'createdAt';
    const sortOrder = criteria.sortOrder || 'desc';

    const orderBy: Prisma.ContractOrderByWithRelationInput = { [sortBy]: sortOrder };

    const [items, total] = await Promise.all([
      prisma.contract.findMany({
        where,
        include: {
          contractType: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
          counterparty: { select: { id: true, name: true, type: true } },
          owner: { select: { id: true, firstName: true, lastName: true, email: true } },
          _count: { select: { documents: { where: { deletedAt: null } } } },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.contract.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getById(organizationId: string, contractId: string) {
    const contract = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
      include: {
        contractType: true,
        department: true,
        counterparty: true,
        owner: { select: { id: true, firstName: true, lastName: true, email: true, jobTitle: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        customFieldValues: {
          include: { field: true },
        },
        documents: {
          where: { deletedAt: null },
          include: {
            uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
            versions: {
              include: {
                createdBy: { select: { id: true, firstName: true, lastName: true } },
              },
              orderBy: { versionNumber: 'desc' },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!contract) throw AppError.notFound('Contract not found');
    return contract;
  }

  async create(
    organizationId: string,
    actorId: string,
    actorPermissions: Set<string>,
    input: {
      title: string;
      contractNumber?: string;
      description?: string;
      contractTypeId: string;
      departmentId: string;
      counterpartyId: string;
      ownerId?: string;
      status: ContractStatus;
      priority: ContractPriority;
      confidentiality: ConfidentialityLevel;
      contractValue?: number | null;
      currency: string;
      effectiveDate?: string | null;
      expirationDate?: string | null;
      signingDate?: string | null;
      autoRenew: boolean;
      tags: string[];
      customFields?: Array<{ fieldId: string; valueText: string | null }>;
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const ownerId = input.ownerId || actorId;

    // Validate status permission if creating directly as APPROVED or ACTIVE
    if (input.status === 'APPROVED' || input.status === 'ACTIVE') {
      const reqPerm = requiredPermissionForStatus(input.status);
      if (!actorPermissions.has(reqPerm)) {
        throw AppError.forbidden(
          `Creating a contract with status ${input.status} requires permission ${reqPerm}`
        );
      }
    }

    // Verify all foreign references belong to same organization
    const [contractType, department, counterparty, owner] = await Promise.all([
      prisma.contractType.findFirst({
        where: { id: input.contractTypeId, organizationId, isActive: true },
      }),
      prisma.department.findFirst({
        where: { id: input.departmentId, organizationId, deletedAt: null, isActive: true },
      }),
      prisma.counterparty.findFirst({
        where: { id: input.counterpartyId, organizationId, deletedAt: null },
      }),
      prisma.user.findFirst({
        where: { id: ownerId, organizationId, isActive: true },
      }),
    ]);

    if (!contractType) throw AppError.badRequest('Invalid contract type for organization');
    if (!department) throw AppError.badRequest('Invalid department for organization');
    if (!counterparty) throw AppError.badRequest('Invalid counterparty for organization');
    if (!owner) throw AppError.badRequest('Invalid contract owner for organization');

    const effectiveDate = parseOptionalDate(input.effectiveDate);
    const expirationDate = parseOptionalDate(input.expirationDate);
    const signingDate = parseOptionalDate(input.signingDate);

    if (effectiveDate && expirationDate && expirationDate < effectiveDate) {
      throw AppError.badRequest('Expiration date cannot be earlier than effective date');
    }

    if (input.customFields && input.customFields.length > 0) {
      const fieldIds = input.customFields.map((f) => f.fieldId);
      const validFields = await prisma.contractCustomField.count({
        where: { id: { in: fieldIds }, organizationId },
      });
      if (validFields !== fieldIds.length) {
        throw AppError.badRequest('One or more custom fields do not belong to this organization');
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      let contractNumber = input.contractNumber?.trim();

      if (!contractNumber) {
        const settings = await tx.organizationSettings.upsert({
          where: { organizationId },
          update: { nextContractSequence: { increment: 1 } },
          create: { organizationId, nextContractSequence: 2 },
        });
        const seqNum = settings.nextContractSequence - 1;
        const year = new Date().getFullYear();
        contractNumber = `${settings.contractNumberPrefix}-${year}-${String(seqNum).padStart(4, '0')}`;
      }

      const contract = await tx.contract.create({
        data: {
          organizationId,
          contractNumber,
          title: input.title.trim(),
          description: input.description,
          contractTypeId: input.contractTypeId,
          departmentId: input.departmentId,
          counterpartyId: input.counterpartyId,
          ownerId,
          createdById: actorId,
          status: input.status,
          priority: input.priority,
          confidentiality: input.confidentiality,
          contractValue:
            input.contractValue !== undefined && input.contractValue !== null
              ? new Prisma.Decimal(input.contractValue)
              : null,
          currency: input.currency.toUpperCase(),
          effectiveDate: effectiveDate ?? null,
          expirationDate: expirationDate ?? null,
          signingDate: signingDate ?? null,
          autoRenew: input.autoRenew,
          tags: input.tags as Prisma.InputJsonValue,
        },
      });

      if (input.customFields && input.customFields.length > 0) {
        await tx.contractCustomFieldValue.createMany({
          data: input.customFields.map((cf) => ({
            contractId: contract.id,
            fieldId: cf.fieldId,
            valueText: cf.valueText,
          })),
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CONTRACT_CREATED',
          entityType: 'Contract',
          entityId: contract.id,
          metadata: {
            contractNumber: contract.contractNumber,
            title: contract.title,
            status: contract.status,
            ownerId,
          },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return contract;
    });

    // Dispatch notifications outside transaction
    await notificationsService.notifyUser({
      organizationId,
      userId: ownerId,
      contractId: created.id,
      type: ownerId === actorId ? 'CONTRACT_CREATED' : 'CONTRACT_ASSIGNED',
      title: ownerId === actorId ? 'Contract Created' : 'New Contract Assigned',
      message: `Contract "${created.title}" (${created.contractNumber}) was created and assigned to you.`,
      metadata: { contractNumber: created.contractNumber },
    });

    return this.getById(organizationId, created.id);
  }

  async update(
    organizationId: string,
    contractId: string,
    actorId: string,
    input: {
      title?: string;
      description?: string | null;
      contractTypeId?: string;
      departmentId?: string;
      counterpartyId?: string;
      ownerId?: string;
      priority?: ContractPriority;
      confidentiality?: ConfidentialityLevel;
      contractValue?: number | null;
      currency?: string;
      effectiveDate?: string | null;
      expirationDate?: string | null;
      signingDate?: string | null;
      autoRenew?: boolean;
      tags?: string[];
      customFields?: Array<{ fieldId: string; valueText: string | null }>;
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Contract not found');

    if (input.contractTypeId) {
      const ct = await prisma.contractType.findFirst({
        where: { id: input.contractTypeId, organizationId },
      });
      if (!ct) throw AppError.badRequest('Invalid contract type');
    }
    if (input.departmentId) {
      const d = await prisma.department.findFirst({
        where: { id: input.departmentId, organizationId, deletedAt: null },
      });
      if (!d) throw AppError.badRequest('Invalid department');
    }
    if (input.counterpartyId) {
      const cp = await prisma.counterparty.findFirst({
        where: { id: input.counterpartyId, organizationId, deletedAt: null },
      });
      if (!cp) throw AppError.badRequest('Invalid counterparty');
    }
    if (input.ownerId) {
      const u = await prisma.user.findFirst({
        where: { id: input.ownerId, organizationId, isActive: true },
      });
      if (!u) throw AppError.badRequest('Invalid owner');
    }

    const effectiveDate = parseOptionalDate(input.effectiveDate);
    const expirationDate = parseOptionalDate(input.expirationDate);
    const signingDate = parseOptionalDate(input.signingDate);

    const nextEffective = effectiveDate !== undefined ? effectiveDate : existing.effectiveDate;
    const nextExpiration = expirationDate !== undefined ? expirationDate : existing.expirationDate;
    if (nextEffective && nextExpiration && nextExpiration < nextEffective) {
      throw AppError.badRequest('Expiration date cannot be earlier than effective date');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const c = await tx.contract.update({
        where: { id: contractId },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.contractTypeId !== undefined ? { contractTypeId: input.contractTypeId } : {}),
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
          ...(input.counterpartyId !== undefined ? { counterpartyId: input.counterpartyId } : {}),
          ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.confidentiality !== undefined ? { confidentiality: input.confidentiality } : {}),
          ...(input.contractValue !== undefined
            ? {
                contractValue:
                  input.contractValue !== null ? new Prisma.Decimal(input.contractValue) : null,
              }
            : {}),
          ...(input.currency !== undefined ? { currency: input.currency.toUpperCase() } : {}),
          ...(effectiveDate !== undefined ? { effectiveDate } : {}),
          ...(expirationDate !== undefined ? { expirationDate } : {}),
          ...(signingDate !== undefined ? { signingDate } : {}),
          ...(input.autoRenew !== undefined ? { autoRenew: input.autoRenew } : {}),
          ...(input.tags !== undefined ? { tags: input.tags as Prisma.InputJsonValue } : {}),
        },
      });

      if (input.customFields) {
        for (const cf of input.customFields) {
          await tx.contractCustomFieldValue.upsert({
            where: { contractId_fieldId: { contractId, fieldId: cf.fieldId } },
            create: { contractId, fieldId: cf.fieldId, valueText: cf.valueText },
            update: { valueText: cf.valueText },
          });
        }
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CONTRACT_UPDATED',
          entityType: 'Contract',
          entityId: contractId,
          metadata: {
            contractNumber: c.contractNumber,
            updatedFields: Object.keys(input),
          },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return c;
    });

    if (input.ownerId && input.ownerId !== existing.ownerId) {
      await notificationsService.notifyUser({
        organizationId,
        userId: input.ownerId,
        contractId,
        type: 'CONTRACT_ASSIGNED',
        title: 'Contract Assigned to You',
        message: `You have been assigned as owner of "${updated.title}" (${updated.contractNumber}).`,
      });
    }

    return this.getById(organizationId, contractId);
  }

  async transitionStatus(
    organizationId: string,
    contractId: string,
    actorId: string,
    actorPermissions: Set<string>,
    targetStatus: ContractStatus,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Contract not found');

    if (!isValidStatusTransition(existing.status, targetStatus)) {
      throw AppError.badRequest(
        `Invalid status transition from ${existing.status} to ${targetStatus}`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const reqPerm = requiredPermissionForStatus(targetStatus);
    if (!actorPermissions.has(reqPerm)) {
      throw AppError.forbidden(
        `Transitioning contract to ${targetStatus} requires permission ${reqPerm}`,
        'MISSING_PERMISSION'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.contract.update({
        where: { id: contractId },
        data: {
          status: targetStatus,
          archivedAt: targetStatus === 'ARCHIVED' ? new Date() : existing.status === 'ARCHIVED' ? null : existing.archivedAt,
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: targetStatus === 'ARCHIVED' ? 'CONTRACT_ARCHIVED' : 'CONTRACT_STATUS_CHANGED',
          entityType: 'Contract',
          entityId: contractId,
          metadata: {
            contractNumber: existing.contractNumber,
            fromStatus: existing.status,
            toStatus: targetStatus,
            ...(reason ? { reason } : {}),
          },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );
    });

    if (existing.ownerId !== actorId) {
      await notificationsService.notifyUser({
        organizationId,
        userId: existing.ownerId,
        contractId,
        type: 'CONTRACT_STATUS_CHANGED',
        title: 'Contract Status Updated',
        message: `"${existing.title}" (${existing.contractNumber}) changed from ${existing.status} to ${targetStatus}.`,
        metadata: { fromStatus: existing.status, toStatus: targetStatus },
      });
    }

    return this.getById(organizationId, contractId);
  }

  async softDelete(
    organizationId: string,
    contractId: string,
    actorId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Contract not found');

    await prisma.$transaction(async (tx) => {
      await tx.contract.update({
        where: { id: contractId },
        data: { deletedAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CONTRACT_DELETED',
          entityType: 'Contract',
          entityId: contractId,
          metadata: { contractNumber: existing.contractNumber, title: existing.title },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );
    });
  }

  async getActivity(organizationId: string, contractId: string) {
    const contract = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!contract) throw AppError.notFound('Contract not found');

    const docs = await prisma.contractDocument.findMany({
      where: { contractId, organizationId },
      select: { id: true },
    });
    const docIds = docs.map((d) => d.id);

    return prisma.auditLog.findMany({
      where: {
        organizationId,
        OR: [
          { entityType: 'Contract', entityId: contractId },
          ...(docIds.length > 0
            ? [{ entityType: 'ContractDocument', entityId: { in: docIds } }]
            : []),
        ],
      },
      include: {
        actor: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}

export const contractsService = new ContractsService();
