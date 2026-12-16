import { Prisma, TemplateStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { evaluateRule, RuleNode } from '../../utils/rule-evaluator';
import {
  SMART_VARIABLE_CATALOG,
  resolveProseMirrorDocument,
} from '../../utils/variable-resolver';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class TemplatesService {
  getVariableCatalog() {
    return SMART_VARIABLE_CATALOG;
  }

  async list(
    organizationId: string,
    query: { q?: string; contractTypeId?: string; publishedOnly?: boolean }
  ) {
    const templates = await prisma.documentTemplate.findMany({
      where: {
        organizationId,
        isActive: true,
        ...(query.contractTypeId ? { contractTypeId: query.contractTypeId } : {}),
        ...(query.q
          ? {
              OR: [
                { name: { contains: query.q, mode: 'insensitive' } },
                { code: { contains: query.q, mode: 'insensitive' } },
                { description: { contains: query.q, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(query.publishedOnly
          ? { versions: { some: { status: 'PUBLISHED' } } }
          : {}),
      },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            fields: { include: { options: true }, orderBy: { displayOrder: 'asc' } },
            conditions: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return templates;
  }

  async getById(organizationId: string, templateId: string) {
    const template = await prisma.documentTemplate.findFirst({
      where: { id: templateId, organizationId },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            fields: { include: { options: true }, orderBy: { displayOrder: 'asc' } },
            conditions: true,
          },
        },
      },
    });
    if (!template) throw AppError.notFound('Template not found');
    return template;
  }

  async create(organizationId: string, actorId: string, input: any) {
    return prisma.$transaction(async (tx) => {
      const template = await tx.documentTemplate.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.toUpperCase().trim(),
          description: input.description,
          contractTypeId: input.contractTypeId ?? null,
          createdById: actorId,
        },
      });

      const version = await tx.documentTemplateVersion.create({
        data: {
          templateId: template.id,
          versionNumber: 1,
          status: 'DRAFT',
          contentJson: input.contentJson as Prisma.InputJsonValue,
          headerText: input.headerText ?? null,
          footerText: input.footerText ?? null,
          clauseIds: (input.clauseIds ?? []) as Prisma.InputJsonValue,
          stylingConfig: (input.stylingConfig ?? {}) as Prisma.InputJsonValue,
          changeSummary: 'Initial template draft',
        },
      });

      await this.syncVersionChildren(tx, version.id, input.fields || [], input.conditions || []);

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'TEMPLATE_CREATED',
          entityType: 'DocumentTemplate',
          entityId: template.id,
          metadata: { name: template.name, code: template.code },
        },
        tx
      );

      return tx.documentTemplate.findUniqueOrThrow({
        where: { id: template.id },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            include: { fields: { include: { options: true } }, conditions: true },
          },
        },
      });
    });
  }

  private async syncVersionChildren(
    tx: Prisma.TransactionClient,
    versionId: string,
    fields: Array<any>,
    conditions: Array<any>
  ) {
    await tx.templateField.deleteMany({ where: { templateVersionId: versionId } });
    await tx.templateCondition.deleteMany({ where: { templateVersionId: versionId } });

    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      const createdField = await tx.templateField.create({
        data: {
          templateVersionId: versionId,
          fieldKey: f.fieldKey,
          label: f.label,
          fieldType: f.fieldType || 'SHORT_TEXT',
          variablePath: f.variablePath,
          isRequired: Boolean(f.isRequired),
          defaultValue: f.defaultValue ?? null,
          displayOrder: f.displayOrder ?? i,
        },
      });
      if (Array.isArray(f.options) && f.options.length > 0) {
        await tx.templateFieldOption.createMany({
          data: f.options.map((o: any, oIdx: number) => ({
            templateFieldId: createdField.id,
            label: o.label,
            value: o.value,
            displayOrder: oIdx,
          })),
        });
      }
    }

    if (conditions.length > 0) {
      await tx.templateCondition.createMany({
        data: conditions.map((c) => ({
          templateVersionId: versionId,
          name: c.name,
          targetBlockKey: c.targetBlockKey,
          ruleJson: c.ruleJson as Prisma.InputJsonValue,
          action: c.action || 'SHOW',
        })),
      });
    }
  }

  async updateDraftVersion(
    organizationId: string,
    templateId: string,
    versionId: string,
    actorId: string,
    input: any
  ) {
    const template = await prisma.documentTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!template) throw AppError.notFound('Template not found');

    const version = await prisma.documentTemplateVersion.findFirst({
      where: { id: versionId, templateId },
    });
    if (!version) throw AppError.notFound('Template version not found');

    if (version.status === 'PUBLISHED' || version.status === 'ARCHIVED') {
      throw AppError.badRequest(
        'Published or archived template versions are immutable. Create a new draft version to edit.',
        'TEMPLATE_VERSION_IMMUTABLE'
      );
    }

    return prisma.$transaction(async (tx) => {
      if (
        input.name !== undefined ||
        input.description !== undefined ||
        input.contractTypeId !== undefined
      ) {
        await tx.documentTemplate.update({
          where: { id: templateId },
          data: {
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.contractTypeId !== undefined
              ? { contractTypeId: input.contractTypeId }
              : {}),
          },
        });
      }

      await tx.documentTemplateVersion.update({
        where: { id: versionId },
        data: {
          contentJson: input.contentJson as Prisma.InputJsonValue,
          headerText: input.headerText ?? null,
          footerText: input.footerText ?? null,
          clauseIds: (input.clauseIds ?? []) as Prisma.InputJsonValue,
          stylingConfig: (input.stylingConfig ?? {}) as Prisma.InputJsonValue,
          ...(input.changeSummary ? { changeSummary: input.changeSummary } : {}),
        },
      });

      await this.syncVersionChildren(tx, versionId, input.fields || [], input.conditions || []);

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'TEMPLATE_UPDATED',
          entityType: 'DocumentTemplate',
          entityId: templateId,
          metadata: { versionId, versionNumber: version.versionNumber },
        },
        tx
      );

      return tx.documentTemplate.findUniqueOrThrow({
        where: { id: templateId },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            include: { fields: { include: { options: true } }, conditions: true },
          },
        },
      });
    });
  }

  async createNewDraftVersion(
    organizationId: string,
    templateId: string,
    actorId: string,
    sourceVersionId?: string
  ) {
    const template = await prisma.documentTemplate.findFirst({
      where: { id: templateId, organizationId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: { fields: { include: { options: true } }, conditions: true },
        },
      },
    });
    if (!template) throw AppError.notFound('Template not found');

    const source =
      (sourceVersionId ? template.versions.find((v) => v.id === sourceVersionId) : null) ||
      template.versions[0];
    if (!source) throw AppError.badRequest('No source template version found');

    const nextNumber = (template.versions[0]?.versionNumber ?? 0) + 1;

    return prisma.$transaction(async (tx) => {
      const created = await tx.documentTemplateVersion.create({
        data: {
          templateId,
          versionNumber: nextNumber,
          status: 'DRAFT',
          contentJson: source.contentJson as Prisma.InputJsonValue,
          headerText: source.headerText,
          footerText: source.footerText,
          clauseIds: source.clauseIds as Prisma.InputJsonValue,
          stylingConfig: source.stylingConfig as Prisma.InputJsonValue,
          changeSummary: `Branched from v${source.versionNumber}`,
        },
      });

      await this.syncVersionChildren(tx, created.id, source.fields, source.conditions);

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'TEMPLATE_VERSION_CREATED',
          entityType: 'DocumentTemplate',
          entityId: templateId,
          metadata: { versionNumber: nextNumber, fromVersion: source.versionNumber },
        },
        tx
      );

      return tx.documentTemplateVersion.findUniqueOrThrow({
        where: { id: created.id },
        include: { fields: { include: { options: true } }, conditions: true },
      });
    });
  }

  async transitionStatus(
    organizationId: string,
    templateId: string,
    versionId: string,
    actorId: string,
    targetStatus: TemplateStatus
  ) {
    const template = await prisma.documentTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!template) throw AppError.notFound('Template not found');

    const version = await prisma.documentTemplateVersion.findFirst({
      where: { id: versionId, templateId },
    });
    if (!version) throw AppError.notFound('Template version not found');

    const allowed: Record<TemplateStatus, TemplateStatus[]> = {
      DRAFT: ['REVIEW_READY', 'PUBLISHED', 'ARCHIVED'],
      REVIEW_READY: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
      PUBLISHED: ['ARCHIVED'],
      ARCHIVED: [],
    };
    if (version.status !== targetStatus && !allowed[version.status].includes(targetStatus)) {
      throw AppError.badRequest(
        `Invalid template status transition from ${version.status} to ${targetStatus}`
      );
    }

    return prisma.$transaction(async (tx) => {
      if (targetStatus === 'PUBLISHED') {
        await tx.documentTemplateVersion.updateMany({
          where: { templateId, status: 'PUBLISHED' },
          data: { status: 'ARCHIVED' },
        });
      }

      const updated = await tx.documentTemplateVersion.update({
        where: { id: versionId },
        data: {
          status: targetStatus,
          ...(targetStatus === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
        },
      });

      if (targetStatus === 'PUBLISHED') {
        await tx.documentTemplate.update({
          where: { id: templateId },
          data: { currentVersionId: updated.id },
        });
      } else if (targetStatus === 'ARCHIVED' && template.currentVersionId === versionId) {
        await tx.documentTemplate.update({
          where: { id: templateId },
          data: { currentVersionId: null },
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action:
            targetStatus === 'PUBLISHED'
              ? 'TEMPLATE_PUBLISHED'
              : targetStatus === 'ARCHIVED'
                ? 'TEMPLATE_ARCHIVED'
                : 'TEMPLATE_STATUS_UPDATED',
          entityType: 'DocumentTemplate',
          entityId: templateId,
          metadata: { versionId, versionNumber: updated.versionNumber, status: targetStatus },
        },
        tx
      );

      return updated;
    });
  }

  async duplicate(organizationId: string, templateId: string, actorId: string) {
    const source = await this.getById(organizationId, templateId);
    const latest = source.versions[0];
    const newCode = `${source.code}_COPY_${Date.now().toString().slice(-4)}`;

    return this.create(organizationId, actorId, {
      name: `${source.name} (Copy)`,
      code: newCode,
      description: source.description,
      contractTypeId: source.contractTypeId,
      contentJson: latest?.contentJson || { type: 'doc', content: [] },
      headerText: latest?.headerText,
      footerText: latest?.footerText,
      clauseIds: latest?.clauseIds || [],
      stylingConfig: latest?.stylingConfig || {},
      fields: latest?.fields || [],
      conditions: latest?.conditions || [],
    });
  }

  async previewVersion(
    organizationId: string,
    templateId: string,
    versionId: string,
    variables: Record<string, unknown>
  ) {
    const template = await prisma.documentTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!template) throw AppError.notFound('Template not found');

    const version = await prisma.documentTemplateVersion.findFirst({
      where: { id: versionId, templateId },
      include: { conditions: true },
    });
    if (!version) throw AppError.notFound('Template version not found');

    const conditionResults: Record<string, boolean> = {};
    for (const c of version.conditions) {
      const matched = evaluateRule(c.ruleJson as unknown as RuleNode, variables);
      conditionResults[c.targetBlockKey] = c.action === 'HIDE' ? !matched : matched;
    }

    const sampleVars: Record<string, unknown> = {};
    for (const v of SMART_VARIABLE_CATALOG) {
      sampleVars[v.key] = v.sampleValue;
    }
    const merged = { ...sampleVars, ...variables };

    const resolvedContent = resolveProseMirrorDocument(
      version.contentJson,
      merged,
      conditionResults
    );

    return {
      templateName: template.name,
      versionNumber: version.versionNumber,
      headerText: version.headerText,
      footerText: version.footerText,
      resolvedContent,
      conditionResults,
    };
  }
}

export const templatesService = new TemplatesService();
