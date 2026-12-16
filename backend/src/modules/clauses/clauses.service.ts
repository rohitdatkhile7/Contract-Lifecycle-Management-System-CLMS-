import { ClauseRiskLevel, ClauseStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

export const DEFAULT_CLAUSE_CATEGORIES = [
  { name: 'Confidentiality', code: 'CONFIDENTIALITY' },
  { name: 'Indemnification', code: 'INDEMNIFICATION' },
  { name: 'Limitation of Liability', code: 'LIMITATION_OF_LIABILITY' },
  { name: 'Termination', code: 'TERMINATION' },
  { name: 'Payment Terms', code: 'PAYMENT_TERMS' },
  { name: 'Intellectual Property', code: 'INTELLECTUAL_PROPERTY' },
  { name: 'Data Protection', code: 'DATA_PROTECTION' },
  { name: 'Dispute Resolution', code: 'DISPUTE_RESOLUTION' },
  { name: 'Governing Law', code: 'GOVERNING_LAW' },
  { name: 'Force Majeure', code: 'FORCE_MAJEURE' },
  { name: 'Warranty', code: 'WARRANTY' },
  { name: 'Non-Disclosure', code: 'NON_DISCLOSURE' },
  { name: 'Non-Compete', code: 'NON_COMPETE' },
  { name: 'Service Levels', code: 'SERVICE_LEVELS' },
];

export class ClausesService {
  async listCategories(organizationId: string) {
    const count = await prisma.clauseCategory.count({ where: { organizationId } });
    if (count === 0) {
      await prisma.clauseCategory.createMany({
        data: DEFAULT_CLAUSE_CATEGORIES.map((c) => ({ organizationId, ...c })),
        skipDuplicates: true,
      });
    }
    return prisma.clauseCategory.findMany({
      where: { organizationId },
      include: { _count: { select: { clauses: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(
    organizationId: string,
    input: { name: string; code: string; description?: string }
  ) {
    return prisma.clauseCategory.create({
      data: {
        organizationId,
        name: input.name.trim(),
        code: input.code.toUpperCase().trim(),
        description: input.description,
      },
    });
  }

  async list(
    organizationId: string,
    query: {
      q?: string;
      categoryId?: string;
      status?: ClauseStatus;
      riskLevel?: ClauseRiskLevel;
      jurisdiction?: string;
    }
  ) {
    return prisma.clauseLibrary.findMany({
      where: {
        organizationId,
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.riskLevel ? { riskLevel: query.riskLevel } : {}),
        ...(query.jurisdiction
          ? { jurisdiction: { contains: query.jurisdiction, mode: 'insensitive' } }
          : {}),
        ...(query.q
          ? {
              OR: [
                { title: { contains: query.q, mode: 'insensitive' } },
                { code: { contains: query.q, mode: 'insensitive' } },
                { description: { contains: query.q, mode: 'insensitive' } },
                {
                  versions: {
                    some: { contentText: { contains: query.q, mode: 'insensitive' } },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        owner: { select: { id: true, firstName: true, lastName: true } },
        variants: { select: { id: true, code: true, title: true, status: true } },
        versions: { orderBy: { versionNumber: 'desc' } },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });
  }

  async getById(organizationId: string, clauseId: string) {
    const clause = await prisma.clauseLibrary.findFirst({
      where: { id: clauseId, organizationId },
      include: {
        category: true,
        owner: { select: { id: true, firstName: true, lastName: true, email: true } },
        parentClause: { select: { id: true, code: true, title: true } },
        variants: {
          include: {
            versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          },
        },
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!clause) throw AppError.notFound('Clause not found');
    return clause;
  }

  async create(organizationId: string, actorId: string, input: any) {
    const category = await prisma.clauseCategory.findFirst({
      where: { id: input.categoryId, organizationId },
    });
    if (!category) throw AppError.badRequest('Clause category not found');

    return prisma.$transaction(async (tx) => {
      const clause = await tx.clauseLibrary.create({
        data: {
          organizationId,
          categoryId: input.categoryId,
          parentClauseId: input.parentClauseId ?? null,
          code: input.code.toUpperCase().trim(),
          title: input.title.trim(),
          description: input.description,
          clauseType: input.clauseType || 'STANDARD',
          jurisdiction: input.jurisdiction,
          language: input.language || 'en',
          riskLevel: input.riskLevel || 'LOW',
          applicableContractTypes: (input.applicableContractTypes ?? []) as Prisma.InputJsonValue,
          ownerId: actorId,
          status: 'DRAFT',
        },
      });

      const version = await tx.clauseVersion.create({
        data: {
          clauseId: clause.id,
          versionNumber: 1,
          status: 'DRAFT',
          contentText: input.contentText,
          contentJson: input.contentJson
            ? (input.contentJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          changeSummary: 'Initial draft version',
          createdById: actorId,
        },
      });

      await tx.clauseLibrary.update({
        where: { id: clause.id },
        data: { currentVersionId: version.id },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_CREATED',
          entityType: 'ClauseLibrary',
          entityId: clause.id,
          metadata: { code: clause.code, title: clause.title },
        },
        tx
      );

      return tx.clauseLibrary.findUniqueOrThrow({
        where: { id: clause.id },
        include: { category: true, versions: { orderBy: { versionNumber: 'desc' } } },
      });
    });
  }

  async updateDraftVersion(
    organizationId: string,
    clauseId: string,
    versionId: string,
    actorId: string,
    input: any
  ) {
    const clause = await prisma.clauseLibrary.findFirst({
      where: { id: clauseId, organizationId },
    });
    if (!clause) throw AppError.notFound('Clause not found');

    const version = await prisma.clauseVersion.findFirst({
      where: { id: versionId, clauseId },
    });
    if (!version) throw AppError.notFound('Clause version not found');
    if (version.status !== 'DRAFT') {
      throw AppError.badRequest(
        'Published or retired clause versions are immutable. Create a new draft version to edit.',
        'CLAUSE_VERSION_IMMUTABLE'
      );
    }

    return prisma.$transaction(async (tx) => {
      await tx.clauseLibrary.update({
        where: { id: clauseId },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.clauseType !== undefined ? { clauseType: input.clauseType } : {}),
          ...(input.jurisdiction !== undefined ? { jurisdiction: input.jurisdiction } : {}),
          ...(input.riskLevel !== undefined ? { riskLevel: input.riskLevel } : {}),
          ...(input.applicableContractTypes !== undefined
            ? {
                applicableContractTypes: input.applicableContractTypes as Prisma.InputJsonValue,
              }
            : {}),
        },
      });

      await tx.clauseVersion.update({
        where: { id: versionId },
        data: {
          contentText: input.contentText,
          ...(input.contentJson !== undefined
            ? {
                contentJson: input.contentJson
                  ? (input.contentJson as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
              }
            : {}),
          ...(input.changeSummary ? { changeSummary: input.changeSummary } : {}),
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_UPDATED',
          entityType: 'ClauseLibrary',
          entityId: clauseId,
          metadata: { versionId, versionNumber: version.versionNumber },
        },
        tx
      );

      return tx.clauseLibrary.findUniqueOrThrow({
        where: { id: clauseId },
        include: { category: true, versions: { orderBy: { versionNumber: 'desc' } } },
      });
    });
  }

  async createNewVersion(
    organizationId: string,
    clauseId: string,
    actorId: string,
    sourceVersionId?: string
  ) {
    const clause = await this.getById(organizationId, clauseId);
    const source =
      (sourceVersionId ? clause.versions.find((v) => v.id === sourceVersionId) : null) ||
      clause.versions[0];
    if (!source) throw AppError.badRequest('No source version available');

    const nextNum = (clause.versions[0]?.versionNumber ?? 0) + 1;

    return prisma.clauseVersion.create({
      data: {
        clauseId,
        versionNumber: nextNum,
        status: 'DRAFT',
        contentText: source.contentText,
        contentJson: source.contentJson ? (source.contentJson as Prisma.InputJsonValue) : Prisma.JsonNull,
        changeSummary: `Draft branched from v${source.versionNumber}`,
        createdById: actorId,
      },
    });
  }

  async publishVersion(
    organizationId: string,
    clauseId: string,
    versionId: string,
    actorId: string
  ) {
    const clause = await prisma.clauseLibrary.findFirst({
      where: { id: clauseId, organizationId },
    });
    if (!clause) throw AppError.notFound('Clause not found');

    const version = await prisma.clauseVersion.findFirst({
      where: { id: versionId, clauseId },
    });
    if (!version) throw AppError.notFound('Clause version not found');

    return prisma.$transaction(async (tx) => {
      await tx.clauseVersion.updateMany({
        where: { clauseId, status: 'PUBLISHED' },
        data: { status: 'RETIRED' },
      });

      const published = await tx.clauseVersion.update({
        where: { id: versionId },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
      });

      await tx.clauseLibrary.update({
        where: { id: clauseId },
        data: { status: 'PUBLISHED', currentVersionId: published.id },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_PUBLISHED',
          entityType: 'ClauseLibrary',
          entityId: clauseId,
          metadata: { versionId, versionNumber: published.versionNumber },
        },
        tx
      );

      return published;
    });
  }

  async retire(organizationId: string, clauseId: string, actorId: string) {
    const clause = await prisma.clauseLibrary.findFirst({
      where: { id: clauseId, organizationId },
    });
    if (!clause) throw AppError.notFound('Clause not found');

    return prisma.$transaction(async (tx) => {
      const updated = await tx.clauseLibrary.update({
        where: { id: clauseId },
        data: { status: 'RETIRED' },
      });
      await tx.clauseVersion.updateMany({
        where: { clauseId, status: 'PUBLISHED' },
        data: { status: 'RETIRED' },
      });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_RETIRED',
          entityType: 'ClauseLibrary',
          entityId: clauseId,
          metadata: { code: clause.code },
        },
        tx
      );
      return updated;
    });
  }

  async duplicate(organizationId: string, clauseId: string, actorId: string) {
    const source = await this.getById(organizationId, clauseId);
    const latest = source.versions[0];
    return this.create(organizationId, actorId, {
      categoryId: source.categoryId,
      parentClauseId: source.parentClauseId,
      code: `${source.code}_COPY_${Date.now().toString().slice(-4)}`,
      title: `${source.title} (Copy)`,
      description: source.description,
      clauseType: source.clauseType,
      jurisdiction: source.jurisdiction,
      language: source.language,
      riskLevel: source.riskLevel,
      applicableContractTypes: source.applicableContractTypes,
      contentText: latest?.contentText || '',
      contentJson: latest?.contentJson || null,
    });
  }

  async compareVersions(organizationId: string, clauseId: string, v1Id: string, v2Id: string) {
    const clause = await this.getById(organizationId, clauseId);
    const v1 = clause.versions.find((v) => v.id === v1Id);
    const v2 = clause.versions.find((v) => v.id === v2Id);
    if (!v1 || !v2) throw AppError.notFound('Clause versions not found');

    return {
      v1: { id: v1.id, versionNumber: v1.versionNumber, contentText: v1.contentText, createdAt: v1.createdAt },
      v2: { id: v2.id, versionNumber: v2.versionNumber, contentText: v2.contentText, createdAt: v2.createdAt },
    };
  }
}

export const clausesService = new ClausesService();
