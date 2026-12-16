import { CustomFieldType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class ContractTypesService {
  async listTypes(organizationId: string, includeInactive = false) {
    return prisma.contractType.findMany({
      where: {
        organizationId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        defaultTemplate: { select: { id: true, name: true, code: true, currentVersionId: true } },
        defaultForm: { select: { id: true, name: true, code: true, currentVersionId: true } },
        defaultWorkflow: { select: { id: true, name: true, code: true, currentVersionId: true } },
        _count: { select: { contracts: { where: { deletedAt: null } }, contractRequests: true } },
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
  }

  async createType(
    organizationId: string,
    actorId: string,
    input: {
      name: string;
      code: string;
      category?: string;
      description?: string;
      defaultTemplateId?: string | null;
      defaultFormId?: string | null;
      defaultWorkflowId?: string | null;
      defaultClauseIds?: string[];
      requiredMetadataFields?: string[];
      allowedDepartmentIds?: string[];
      allowedRoleIds?: string[];
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const created = await tx.contractType.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.toUpperCase().trim(),
          category: input.category || 'COMMERCIAL',
          description: input.description,
          defaultTemplateId: input.defaultTemplateId ?? null,
          defaultFormId: input.defaultFormId ?? null,
          defaultWorkflowId: input.defaultWorkflowId ?? null,
          defaultClauseIds: (input.defaultClauseIds ?? []) as Prisma.InputJsonValue,
          requiredMetadataFields: (input.requiredMetadataFields ?? []) as Prisma.InputJsonValue,
          allowedDepartmentIds: (input.allowedDepartmentIds ?? []) as Prisma.InputJsonValue,
          allowedRoleIds: (input.allowedRoleIds ?? []) as Prisma.InputJsonValue,
          isSystem: false,
        },
        include: {
          defaultTemplate: { select: { id: true, name: true, code: true, currentVersionId: true } },
          defaultForm: { select: { id: true, name: true, code: true, currentVersionId: true } },
          defaultWorkflow: { select: { id: true, name: true, code: true, currentVersionId: true } },
        },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CONTRACT_TYPE_CREATED',
          entityType: 'ContractType',
          entityId: created.id,
          metadata: { name: created.name, code: created.code },
        },
        tx
      );
      return created;
    });
  }

  async updateType(
    organizationId: string,
    id: string,
    actorId: string,
    input: {
      name?: string;
      category?: string;
      description?: string | null;
      defaultTemplateId?: string | null;
      defaultFormId?: string | null;
      defaultWorkflowId?: string | null;
      defaultClauseIds?: string[];
      requiredMetadataFields?: string[];
      allowedDepartmentIds?: string[];
      allowedRoleIds?: string[];
      isActive?: boolean;
    }
  ) {
    const existing = await prisma.contractType.findFirst({ where: { id, organizationId } });
    if (!existing) throw AppError.notFound('Contract type not found');

    return prisma.$transaction(async (tx) => {
      const updated = await tx.contractType.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.defaultTemplateId !== undefined ? { defaultTemplateId: input.defaultTemplateId } : {}),
          ...(input.defaultFormId !== undefined ? { defaultFormId: input.defaultFormId } : {}),
          ...(input.defaultWorkflowId !== undefined ? { defaultWorkflowId: input.defaultWorkflowId } : {}),
          ...(input.defaultClauseIds !== undefined
            ? { defaultClauseIds: input.defaultClauseIds as Prisma.InputJsonValue }
            : {}),
          ...(input.requiredMetadataFields !== undefined
            ? { requiredMetadataFields: input.requiredMetadataFields as Prisma.InputJsonValue }
            : {}),
          ...(input.allowedDepartmentIds !== undefined
            ? { allowedDepartmentIds: input.allowedDepartmentIds as Prisma.InputJsonValue }
            : {}),
          ...(input.allowedRoleIds !== undefined
            ? { allowedRoleIds: input.allowedRoleIds as Prisma.InputJsonValue }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          defaultTemplate: { select: { id: true, name: true, code: true, currentVersionId: true } },
          defaultForm: { select: { id: true, name: true, code: true, currentVersionId: true } },
          defaultWorkflow: { select: { id: true, name: true, code: true, currentVersionId: true } },
        },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CONTRACT_TYPE_UPDATED',
          entityType: 'ContractType',
          entityId: id,
          metadata: { updatedFields: Object.keys(input) },
        },
        tx
      );
      return updated;
    });
  }

  async listCustomFields(organizationId: string, includeInactive = false) {
    return prisma.contractCustomField.findMany({
      where: {
        organizationId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCustomField(
    organizationId: string,
    actorId: string,
    input: {
      fieldKey: string;
      label: string;
      fieldType: CustomFieldType;
      options?: string[];
      isRequired: boolean;
      displayOrder: number;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const field = await tx.contractCustomField.create({
        data: {
          organizationId,
          fieldKey: input.fieldKey,
          label: input.label.trim(),
          fieldType: input.fieldType,
          options: input.options ? (input.options as Prisma.InputJsonValue) : Prisma.JsonNull,
          isRequired: input.isRequired,
          displayOrder: input.displayOrder,
        },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CUSTOM_FIELD_CREATED',
          entityType: 'ContractCustomField',
          entityId: field.id,
          metadata: { fieldKey: field.fieldKey, label: field.label },
        },
        tx
      );
      return field;
    });
  }

  async updateCustomField(
    organizationId: string,
    id: string,
    actorId: string,
    input: {
      label?: string;
      options?: string[] | null;
      isRequired?: boolean;
      isActive?: boolean;
      displayOrder?: number;
    }
  ) {
    const existing = await prisma.contractCustomField.findFirst({ where: { id, organizationId } });
    if (!existing) throw AppError.notFound('Custom field not found');

    return prisma.$transaction(async (tx) => {
      const updated = await tx.contractCustomField.update({
        where: { id },
        data: {
          ...(input.label !== undefined ? { label: input.label.trim() } : {}),
          ...(input.options !== undefined
            ? { options: input.options ? (input.options as Prisma.InputJsonValue) : Prisma.JsonNull }
            : {}),
          ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CUSTOM_FIELD_UPDATED',
          entityType: 'ContractCustomField',
          entityId: id,
          metadata: { updatedFields: Object.keys(input) },
        },
        tx
      );
      return updated;
    });
  }
}

export const contractTypesService = new ContractTypesService();
