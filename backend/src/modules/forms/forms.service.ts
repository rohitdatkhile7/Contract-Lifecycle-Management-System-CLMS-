import { FormFieldType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { evaluateRule, RuleNode } from '../../utils/rule-evaluator';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class FormsService {
  async list(organizationId: string, includeInactive = false) {
    return prisma.requestForm.findMany({
      where: {
        organizationId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            fields: { orderBy: { displayOrder: 'asc' } },
          },
        },
        _count: { select: { defaultForTypes: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getById(organizationId: string, formId: string) {
    const form = await prisma.requestForm.findFirst({
      where: { id: formId, organizationId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            fields: { orderBy: { displayOrder: 'asc' } },
          },
        },
      },
    });
    if (!form) throw AppError.notFound('Request form not found');
    return form;
  }

  async create(
    organizationId: string,
    actorId: string,
    input: {
      name: string;
      code: string;
      description?: string;
      fields: Array<{
        fieldKey: string;
        label: string;
        fieldType: FormFieldType;
        description?: string | null;
        placeholder?: string | null;
        isRequired: boolean;
        isReadOnly: boolean;
        defaultValue?: string | null;
        validationRules: Record<string, unknown>;
        options: Array<{ label: string; value: string }>;
        visibilityRule?: unknown;
        contractMapping?: string | null;
        variableMapping?: string | null;
        displayOrder: number;
      }>;
      logicRules: unknown[];
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const form = await tx.requestForm.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.toUpperCase().trim(),
          description: input.description,
        },
      });

      const version = await tx.requestFormVersion.create({
        data: {
          formId: form.id,
          versionNumber: 1,
          status: 'DRAFT',
          logicRules: input.logicRules as Prisma.InputJsonValue,
        },
      });

      if (input.fields.length > 0) {
        await tx.requestFormField.createMany({
          data: input.fields.map((f, idx) => ({
            formVersionId: version.id,
            fieldKey: f.fieldKey,
            label: f.label.trim(),
            fieldType: f.fieldType,
            description: f.description ?? null,
            placeholder: f.placeholder ?? null,
            isRequired: f.isRequired,
            isReadOnly: f.isReadOnly,
            defaultValue: f.defaultValue ?? null,
            validationRules: f.validationRules as Prisma.InputJsonValue,
            options: f.options as Prisma.InputJsonValue,
            visibilityRule: f.visibilityRule
              ? (f.visibilityRule as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            contractMapping: f.contractMapping ?? null,
            variableMapping: f.variableMapping ?? null,
            displayOrder: f.displayOrder ?? idx,
          })),
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'FORM_CREATED',
          entityType: 'RequestForm',
          entityId: form.id,
          metadata: { name: form.name, code: form.code },
        },
        tx
      );

      return tx.requestForm.findUniqueOrThrow({
        where: { id: form.id },
        include: {
          versions: {
            include: { fields: { orderBy: { displayOrder: 'asc' } } },
            orderBy: { versionNumber: 'desc' },
          },
        },
      });
    });
  }

  async updateDraftVersion(
    organizationId: string,
    formId: string,
    versionId: string,
    actorId: string,
    input: {
      name?: string;
      description?: string | null;
      isActive?: boolean;
      fields: Array<any>;
      logicRules: unknown[];
    }
  ) {
    const form = await prisma.requestForm.findFirst({ where: { id: formId, organizationId } });
    if (!form) throw AppError.notFound('Form not found');

    const version = await prisma.requestFormVersion.findFirst({
      where: { id: versionId, formId },
    });
    if (!version) throw AppError.notFound('Form version not found');
    if (version.status !== 'DRAFT') {
      throw AppError.badRequest(
        'Published or archived form versions are immutable. Create a new draft version to edit.',
        'FORM_VERSION_IMMUTABLE'
      );
    }

    return prisma.$transaction(async (tx) => {
      if (input.name !== undefined || input.description !== undefined || input.isActive !== undefined) {
        await tx.requestForm.update({
          where: { id: formId },
          data: {
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
        });
      }

      await tx.requestFormVersion.update({
        where: { id: versionId },
        data: { logicRules: input.logicRules as Prisma.InputJsonValue },
      });

      await tx.requestFormField.deleteMany({ where: { formVersionId: versionId } });
      if (input.fields.length > 0) {
        await tx.requestFormField.createMany({
          data: input.fields.map((f, idx) => ({
            formVersionId: versionId,
            fieldKey: f.fieldKey,
            label: f.label.trim(),
            fieldType: f.fieldType,
            description: f.description ?? null,
            placeholder: f.placeholder ?? null,
            isRequired: Boolean(f.isRequired),
            isReadOnly: Boolean(f.isReadOnly),
            defaultValue: f.defaultValue ?? null,
            validationRules: (f.validationRules ?? {}) as Prisma.InputJsonValue,
            options: (f.options ?? []) as Prisma.InputJsonValue,
            visibilityRule: f.visibilityRule
              ? (f.visibilityRule as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            contractMapping: f.contractMapping ?? null,
            variableMapping: f.variableMapping ?? null,
            displayOrder: f.displayOrder ?? idx,
          })),
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'FORM_UPDATED',
          entityType: 'RequestForm',
          entityId: formId,
          metadata: { versionId, fieldCount: input.fields.length },
        },
        tx
      );

      return tx.requestForm.findUniqueOrThrow({
        where: { id: formId },
        include: {
          versions: {
            include: { fields: { orderBy: { displayOrder: 'asc' } } },
            orderBy: { versionNumber: 'desc' },
          },
        },
      });
    });
  }

  async publishVersion(
    organizationId: string,
    formId: string,
    versionId: string,
    actorId: string
  ) {
    const form = await prisma.requestForm.findFirst({ where: { id: formId, organizationId } });
    if (!form) throw AppError.notFound('Form not found');

    const version = await prisma.requestFormVersion.findFirst({
      where: { id: versionId, formId },
      include: { fields: true },
    });
    if (!version) throw AppError.notFound('Form version not found');
    if (version.status === 'PUBLISHED') {
      throw AppError.badRequest('Form version is already published');
    }
    if (version.fields.length === 0) {
      throw AppError.badRequest('Cannot publish an empty form with zero fields');
    }

    return prisma.$transaction(async (tx) => {
      // Archive previously published versions
      await tx.requestFormVersion.updateMany({
        where: { formId, status: 'PUBLISHED' },
        data: { status: 'ARCHIVED' },
      });

      const published = await tx.requestFormVersion.update({
        where: { id: versionId },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
        include: { fields: { orderBy: { displayOrder: 'asc' } } },
      });

      await tx.requestForm.update({
        where: { id: formId },
        data: { currentVersionId: published.id },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'FORM_PUBLISHED',
          entityType: 'RequestForm',
          entityId: formId,
          metadata: { versionId: published.id, versionNumber: published.versionNumber },
        },
        tx
      );

      return published;
    });
  }

  async cloneToDraft(
    organizationId: string,
    formId: string,
    actorId: string,
    sourceVersionId?: string
  ) {
    const form = await prisma.requestForm.findFirst({
      where: { id: formId, organizationId },
      include: {
        versions: {
          include: { fields: { orderBy: { displayOrder: 'asc' } } },
          orderBy: { versionNumber: 'desc' },
        },
      },
    });
    if (!form) throw AppError.notFound('Form not found');

    const existingDraft = form.versions.find((v) => v.status === 'DRAFT');
    if (existingDraft) {
      return existingDraft;
    }

    const source =
      (sourceVersionId ? form.versions.find((v) => v.id === sourceVersionId) : null) ||
      form.versions[0];
    if (!source) throw AppError.badRequest('No source version available');

    const nextNum = (form.versions[0]?.versionNumber ?? 0) + 1;

    return prisma.$transaction(async (tx) => {
      const created = await tx.requestFormVersion.create({
        data: {
          formId,
          versionNumber: nextNum,
          status: 'DRAFT',
          logicRules: source.logicRules as Prisma.InputJsonValue,
        },
      });

      if (source.fields.length > 0) {
        await tx.requestFormField.createMany({
          data: source.fields.map((f) => ({
            formVersionId: created.id,
            fieldKey: f.fieldKey,
            label: f.label,
            fieldType: f.fieldType,
            description: f.description,
            placeholder: f.placeholder,
            isRequired: f.isRequired,
            isReadOnly: f.isReadOnly,
            defaultValue: f.defaultValue,
            validationRules: f.validationRules as Prisma.InputJsonValue,
            options: f.options as Prisma.InputJsonValue,
            visibilityRule: f.visibilityRule
              ? (f.visibilityRule as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            contractMapping: f.contractMapping,
            variableMapping: f.variableMapping,
            displayOrder: f.displayOrder,
          })),
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'FORM_VERSION_CLONED',
          entityType: 'RequestForm',
          entityId: formId,
          metadata: { newVersionNumber: nextNum },
        },
        tx
      );

      return tx.requestFormVersion.findUniqueOrThrow({
        where: { id: created.id },
        include: { fields: { orderBy: { displayOrder: 'asc' } } },
      });
    });
  }

  async evaluateSubmission(
    formVersionId: string,
    values: Record<string, unknown>,
    enforceRequired = true
  ) {
    const version = await prisma.requestFormVersion.findUnique({
      where: { id: formVersionId },
      include: { fields: { orderBy: { displayOrder: 'asc' } } },
    });
    if (!version) throw AppError.notFound('Form version not found');

    const visibility: Record<string, boolean> = {};
    const errors: Array<{ fieldKey: string; message: string }> = [];

    for (const field of version.fields) {
      const visible = evaluateRule(field.visibilityRule as RuleNode | null, values);
      visibility[field.fieldKey] = visible;

      if (!visible) continue;

      const val = values[field.fieldKey];
      const isEmpty =
        val === undefined ||
        val === null ||
        val === '' ||
        (Array.isArray(val) && val.length === 0);

      if (enforceRequired && field.isRequired && isEmpty) {
        errors.push({ fieldKey: field.fieldKey, message: `${field.label} is required` });
        continue;
      }

      if (!isEmpty) {
        if (
          (field.fieldType === 'NUMBER' || field.fieldType === 'CURRENCY') &&
          Number.isNaN(Number(val))
        ) {
          errors.push({ fieldKey: field.fieldKey, message: `${field.label} must be a number` });
        }
        if (field.fieldType === 'EMAIL' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val))) {
          errors.push({ fieldKey: field.fieldKey, message: `${field.label} must be a valid email` });
        }
      }
    }

    return {
      valid: errors.length === 0,
      visibility,
      errors,
      fields: version.fields,
    };
  }
}

export const formsService = new FormsService();
