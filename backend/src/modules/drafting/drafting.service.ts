import { DocumentOutputFormat, Prisma } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../config/database';
import { getStorageProvider } from '../../storage/storage.factory';
import { AppError } from '../../utils/app-error';
import { evaluateRule, RuleNode } from '../../utils/rule-evaluator';
import {
  buildContractVariableMap,
  interpolateVariablesInText,
  resolveProseMirrorDocument,
} from '../../utils/variable-resolver';
import { auditLogService } from '../audit-logs/audit-logs.service';
import { notificationsService } from '../notifications/notifications.service';
import {
  extractPlainTextFromProseMirror,
  renderDocxBuffer,
  renderPdfBuffer,
} from './document-renderer';

export class DraftingService {
  private async loadContractContext(organizationId: string, contractId: string) {
    const contract = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
      include: {
        organization: true,
        counterparty: true,
        contractType: {
          include: {
            defaultTemplate: {
              include: {
                versions: {
                  where: { status: 'PUBLISHED' },
                  orderBy: { versionNumber: 'desc' },
                  take: 1,
                  include: { conditions: true },
                },
              },
            },
          },
        },
        department: true,
        requests: {
          include: { submission: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        clauseInstances: {
          include: {
            clause: { select: { id: true, code: true, title: true, parentClauseId: true } },
            clauseVersion: { select: { id: true, versionNumber: true, status: true } },
          },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
    if (!contract) throw AppError.notFound('Contract not found');
    return contract;
  }

  async getWorkspace(organizationId: string, contractId: string) {
    const contract = await this.loadContractContext(organizationId, contractId);
    const draft = await prisma.contractDraft.findUnique({
      where: { contractId },
      include: {
        versions: {
          include: {
            author: { select: { id: true, firstName: true, lastName: true, email: true } },
            templateVersion: {
              include: { template: { select: { id: true, name: true, code: true } } },
            },
          },
          orderBy: { versionNumber: 'desc' },
        },
        generationJobs: {
          include: { records: true },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    const submissionValues =
      (contract.requests[0]?.submission?.values as Record<string, unknown>) || {};
    const defaultVariables = buildContractVariableMap({
      organization: contract.organization,
      counterparty: contract.counterparty,
      contract,
      overrides: submissionValues,
    });

    return {
      contract,
      draft,
      clauseInstances: contract.clauseInstances,
      defaultVariables,
    };
  }

  async initializeDraft(
    organizationId: string,
    contractId: string,
    actorId: string,
    input: {
      templateVersionId?: string;
      variableOverrides: Record<string, unknown>;
      title?: string;
    }
  ) {
    const contract = await this.loadContractContext(organizationId, contractId);
    const submissionValues =
      (contract.requests[0]?.submission?.values as Record<string, unknown>) || {};

    const variables = buildContractVariableMap({
      organization: contract.organization,
      counterparty: contract.counterparty,
      contract,
      overrides: { ...submissionValues, ...input.variableOverrides },
    });

    let templateVersion = null;
    if (input.templateVersionId) {
      templateVersion = await prisma.documentTemplateVersion.findFirst({
        where: {
          id: input.templateVersionId,
          template: { organizationId },
        },
        include: { conditions: true },
      });
      if (!templateVersion) throw AppError.notFound('Template version not found');
      if (templateVersion.status !== 'PUBLISHED') {
        throw AppError.badRequest(
          'Only published templates can be used to initialize contract drafts',
          'TEMPLATE_NOT_PUBLISHED'
        );
      }
    } else if (contract.contractType.defaultTemplate?.versions[0]) {
      templateVersion = contract.contractType.defaultTemplate.versions[0];
    }

    let contentJson: any = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: contract.title }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `This agreement (${contract.contractNumber}) is entered into between ${contract.organization.legalName || contract.organization.name} and ${contract.counterparty.name}.`,
            },
          ],
        },
      ],
    };

    let headerText: string | null = `${contract.title} (${contract.contractNumber})`;
    let footerText: string | null = 'Confidential';
    let clauseIdsToAttach: string[] = Array.isArray(contract.contractType.defaultClauseIds)
      ? (contract.contractType.defaultClauseIds as string[])
      : [];

    if (templateVersion) {
      const conditionResults: Record<string, boolean> = {};
      for (const c of templateVersion.conditions) {
        const matched = evaluateRule(c.ruleJson as unknown as RuleNode, variables);
        conditionResults[c.targetBlockKey] = c.action === 'HIDE' ? !matched : matched;
      }

      contentJson = resolveProseMirrorDocument(
        templateVersion.contentJson,
        variables,
        conditionResults
      );
      headerText = templateVersion.headerText
        ? interpolateVariablesInText(templateVersion.headerText, variables)
        : headerText;
      footerText = templateVersion.footerText
        ? interpolateVariablesInText(templateVersion.footerText, variables)
        : footerText;

      const tplClauseIds = Array.isArray(templateVersion.clauseIds)
        ? (templateVersion.clauseIds as string[])
        : [];
      if (tplClauseIds.length > 0) {
        clauseIdsToAttach = Array.from(new Set([...clauseIdsToAttach, ...tplClauseIds]));
      }
    }

    await prisma.$transaction(async (tx) => {
      // Attach default clauses as immutable snapshots if contract has none yet
      const existingClauseCount = await tx.contractClauseInstance.count({ where: { contractId } });
      const attachedSnapshots: Array<{ titleSnapshot: string; renderedContent: string }> = [];

      if (existingClauseCount === 0 && clauseIdsToAttach.length > 0) {
        const clauses = await tx.clauseLibrary.findMany({
          where: { id: { in: clauseIdsToAttach }, organizationId, status: 'PUBLISHED' },
          include: {
            versions: { where: { status: 'PUBLISHED' }, orderBy: { versionNumber: 'desc' }, take: 1 },
          },
        });
        for (let i = 0; i < clauses.length; i++) {
          const cl = clauses[i];
          const ver = cl.versions[0];
          if (!ver) continue;
          const rendered = interpolateVariablesInText(ver.contentText, variables);
          await tx.contractClauseInstance.create({
            data: {
              organizationId,
              contractId,
              clauseId: cl.id,
              clauseVersionId: ver.id,
              titleSnapshot: cl.title,
              renderedContent: rendered,
              contentJson: ver.contentJson
                ? (ver.contentJson as Prisma.InputJsonValue)
                : Prisma.JsonNull,
              displayOrder: i,
              insertedById: actorId,
            },
          });
          attachedSnapshots.push({ titleSnapshot: cl.title, renderedContent: rendered });
        }
      }

      const existingDraft = await tx.contractDraft.findUnique({
        where: { contractId },
        include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
      });

      const draft =
        existingDraft ||
        (await tx.contractDraft.create({
          data: {
            organizationId,
            contractId,
            title: input.title || `${contract.title} — Draft`,
            createdById: actorId,
          },
        }));

      const nextVersionNum = (existingDraft?.versions[0]?.versionNumber ?? 0) + 1;
      const version = await tx.contractDraftVersion.create({
        data: {
          draftId: draft.id,
          versionNumber: nextVersionNum,
          templateVersionId: templateVersion?.id ?? null,
          contentJson: contentJson as Prisma.InputJsonValue,
          plainText: extractPlainTextFromProseMirror(contentJson),
          variableValues: variables as Prisma.InputJsonValue,
          clauseSnapshots: attachedSnapshots as Prisma.InputJsonValue,
          headerText,
          footerText,
          changeSummary: templateVersion
            ? `Initialized from template v${templateVersion.versionNumber}`
            : 'Initialized blank contract draft',
          authorId: actorId,
        },
      });

      await tx.contractDraft.update({
        where: { id: draft.id },
        data: { currentVersionId: version.id },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'DRAFT_INITIALIZED',
          entityType: 'ContractDraft',
          entityId: draft.id,
          metadata: {
            contractId,
            versionNumber: nextVersionNum,
            templateVersionId: templateVersion?.id,
          },
        },
        tx
      );
    });

    return this.getWorkspace(organizationId, contractId);
  }

  async saveDraft(
    organizationId: string,
    draftId: string,
    actorId: string,
    input: {
      contentJson: Record<string, unknown>;
      variableValues?: Record<string, unknown>;
      headerText?: string | null;
      footerText?: string | null;
      changeSummary?: string;
      createNewVersion: boolean;
    }
  ) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
        contract: {
          include: {
            clauseInstances: { orderBy: { displayOrder: 'asc' } },
          },
        },
      },
    });
    if (!draft) throw AppError.notFound('Contract draft not found');

    const latest = draft.versions[0];
    const plainText = extractPlainTextFromProseMirror(input.contentJson);
    const clauseSnapshots = draft.contract.clauseInstances.map((ci) => ({
      clauseId: ci.clauseId,
      clauseVersionId: ci.clauseVersionId,
      titleSnapshot: ci.titleSnapshot,
      renderedContent: ci.renderedContent,
    }));

    // Always preserve historical versions — create a new version if content changed or explicitly requested
    const contentChanged = !latest || latest.plainText !== plainText;
    if (!latest || input.createNewVersion || contentChanged) {
      const nextNum = (latest?.versionNumber ?? 0) + 1;
      const version = await prisma.$transaction(async (tx) => {
        const created = await tx.contractDraftVersion.create({
          data: {
            draftId,
            versionNumber: nextNum,
            templateVersionId: latest?.templateVersionId ?? null,
            contentJson: input.contentJson as Prisma.InputJsonValue,
            plainText,
            variableValues: (input.variableValues ?? latest?.variableValues ?? {}) as Prisma.InputJsonValue,
            clauseSnapshots: clauseSnapshots as Prisma.InputJsonValue,
            headerText: input.headerText !== undefined ? input.headerText : latest?.headerText,
            footerText: input.footerText !== undefined ? input.footerText : latest?.footerText,
            changeSummary: input.changeSummary || `Draft v${nextNum}`,
            authorId: actorId,
          },
        });

        await tx.contractDraft.update({
          where: { id: draftId },
          data: { currentVersionId: created.id },
        });

        await auditLogService.record(
          {
            organizationId,
            actorId,
            action: 'DRAFT_VERSION_CREATED',
            entityType: 'ContractDraft',
            entityId: draftId,
            metadata: { contractId: draft.contractId, versionNumber: nextNum },
          },
          tx
        );

        return created;
      });

      if (draft.contract.ownerId !== actorId) {
        await notificationsService.notifyUser({
          organizationId,
          userId: draft.contract.ownerId,
          contractId: draft.contractId,
          type: 'DRAFT_VERSION_CREATED',
          title: 'New Contract Draft Version Saved',
          message: `Version ${version.versionNumber} of "${draft.contract.title}" was saved.`,
        });
      }
    }

    return this.getWorkspace(organizationId, draft.contractId);
  }

  async restoreVersion(
    organizationId: string,
    draftId: string,
    versionId: string,
    actorId: string
  ) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
      include: { versions: { orderBy: { versionNumber: 'desc' } } },
    });
    if (!draft) throw AppError.notFound('Draft not found');

    const source = draft.versions.find((v) => v.id === versionId);
    if (!source) throw AppError.notFound('Draft version not found');

    return this.saveDraft(organizationId, draftId, actorId, {
      contentJson: source.contentJson as Record<string, unknown>,
      variableValues: source.variableValues as Record<string, unknown>,
      headerText: source.headerText,
      footerText: source.footerText,
      changeSummary: `Restored from v${source.versionNumber}`,
      createNewVersion: true,
    });
  }

  async compareVersions(organizationId: string, draftId: string, v1Id: string, v2Id: string) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
      include: { versions: true },
    });
    if (!draft) throw AppError.notFound('Draft not found');

    const v1 = draft.versions.find((v) => v.id === v1Id);
    const v2 = draft.versions.find((v) => v.id === v2Id);
    if (!v1 || !v2) throw AppError.notFound('Draft versions not found');

    return {
      v1: { id: v1.id, versionNumber: v1.versionNumber, plainText: v1.plainText, createdAt: v1.createdAt },
      v2: { id: v2.id, versionNumber: v2.versionNumber, plainText: v2.plainText, createdAt: v2.createdAt },
    };
  }

  async insertClause(
    organizationId: string,
    draftId: string,
    actorId: string,
    input: { clauseId: string; clauseVersionId?: string; displayOrder?: number }
  ) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    if (!draft) throw AppError.notFound('Draft not found');

    const clause = await prisma.clauseLibrary.findFirst({
      where: { id: input.clauseId, organizationId },
      include: { versions: { orderBy: { versionNumber: 'desc' } } },
    });
    if (!clause) throw AppError.notFound('Clause not found');

    const version = input.clauseVersionId
      ? clause.versions.find((v) => v.id === input.clauseVersionId)
      : clause.versions.find((v) => v.status === 'PUBLISHED') || clause.versions[0];
    if (!version || version.status !== 'PUBLISHED') {
      throw AppError.badRequest('Only published clause versions can be inserted into contracts');
    }

    const vars = (draft.versions[0]?.variableValues as Record<string, unknown>) || {};
    const renderedContent = interpolateVariablesInText(version.contentText, vars);
    const maxOrder = await prisma.contractClauseInstance.count({
      where: { contractId: draft.contractId },
    });

    return prisma.$transaction(async (tx) => {
      const instance = await tx.contractClauseInstance.create({
        data: {
          organizationId,
          contractId: draft.contractId,
          clauseId: clause.id,
          clauseVersionId: version.id,
          titleSnapshot: clause.title,
          renderedContent,
          contentJson: version.contentJson
            ? (version.contentJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          displayOrder: input.displayOrder ?? maxOrder,
          insertedById: actorId,
        },
        include: {
          clause: { select: { id: true, code: true, title: true } },
          clauseVersion: { select: { id: true, versionNumber: true } },
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_INSERTED',
          entityType: 'Contract',
          entityId: draft.contractId,
          metadata: {
            clauseCode: clause.code,
            clauseVersionNumber: version.versionNumber,
            instanceId: instance.id,
          },
        },
        tx
      );

      return instance;
    });
  }

  async replaceClause(
    organizationId: string,
    draftId: string,
    instanceId: string,
    actorId: string,
    input: { clauseId: string; clauseVersionId?: string }
  ) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!draft) throw AppError.notFound('Draft not found');

    const existing = await prisma.contractClauseInstance.findFirst({
      where: { id: instanceId, contractId: draft.contractId, organizationId },
    });
    if (!existing) throw AppError.notFound('Contract clause instance not found');

    const clause = await prisma.clauseLibrary.findFirst({
      where: { id: input.clauseId, organizationId },
      include: { versions: { orderBy: { versionNumber: 'desc' } } },
    });
    if (!clause) throw AppError.notFound('Replacement clause not found');

    const version = input.clauseVersionId
      ? clause.versions.find((v) => v.id === input.clauseVersionId)
      : clause.versions.find((v) => v.status === 'PUBLISHED') || clause.versions[0];
    if (!version || version.status !== 'PUBLISHED') {
      throw AppError.badRequest('Replacement clause must have a published version');
    }

    const vars = (draft.versions[0]?.variableValues as Record<string, unknown>) || {};
    const renderedContent = interpolateVariablesInText(version.contentText, vars);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.contractClauseInstance.update({
        where: { id: instanceId },
        data: {
          clauseId: clause.id,
          clauseVersionId: version.id,
          titleSnapshot: clause.title,
          renderedContent,
          contentJson: version.contentJson
            ? (version.contentJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        },
        include: {
          clause: { select: { id: true, code: true, title: true } },
          clauseVersion: { select: { id: true, versionNumber: true } },
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_REPLACED',
          entityType: 'Contract',
          entityId: draft.contractId,
          metadata: {
            instanceId,
            previousClauseId: existing.clauseId,
            newClauseCode: clause.code,
            newVersionNumber: version.versionNumber,
          },
        },
        tx
      );

      return updated;
    });
  }

  async removeClause(
    organizationId: string,
    draftId: string,
    instanceId: string,
    actorId: string
  ) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
    });
    if (!draft) throw AppError.notFound('Draft not found');

    const existing = await prisma.contractClauseInstance.findFirst({
      where: { id: instanceId, contractId: draft.contractId, organizationId },
    });
    if (!existing) throw AppError.notFound('Clause instance not found');

    await prisma.$transaction(async (tx) => {
      await tx.contractClauseInstance.delete({ where: { id: instanceId } });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'CLAUSE_REMOVED',
          entityType: 'Contract',
          entityId: draft.contractId,
          metadata: { titleSnapshot: existing.titleSnapshot, clauseId: existing.clauseId },
        },
        tx
      );
    });
  }

  async reorderClauses(organizationId: string, draftId: string, instanceIds: string[]) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
    });
    if (!draft) throw AppError.notFound('Draft not found');

    await prisma.$transaction(
      instanceIds.map((id, idx) =>
        prisma.contractClauseInstance.updateMany({
          where: { id, contractId: draft.contractId, organizationId },
          data: { displayOrder: idx },
        })
      )
    );
  }

  async generateDocument(
    organizationId: string,
    draftId: string,
    actorId: string,
    input: {
      format: DocumentOutputFormat;
      draftVersionId?: string;
      saveToRepository: boolean;
      documentTitle?: string;
    }
  ) {
    const draft = await prisma.contractDraft.findFirst({
      where: { id: draftId, organizationId },
      include: {
        contract: {
          include: {
            clauseInstances: { orderBy: { displayOrder: 'asc' } },
          },
        },
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!draft) throw AppError.notFound('Contract draft not found');

    const targetVersion =
      (input.draftVersionId
        ? draft.versions.find((v) => v.id === input.draftVersionId)
        : draft.versions.find((v) => v.id === draft.currentVersionId)) || draft.versions[0];
    if (!targetVersion) throw AppError.badRequest('No draft version available to generate');

    const job = await prisma.documentGenerationJob.create({
      data: {
        organizationId,
        draftId,
        draftVersionId: targetVersion.id,
        format: input.format,
        status: 'PROCESSING',
        requestedById: actorId,
      },
    });

    try {
      const renderInput = {
        title: draft.contract.title,
        contractNumber: draft.contract.contractNumber,
        headerText: targetVersion.headerText,
        footerText: targetVersion.footerText,
        contentJson: targetVersion.contentJson,
        variables: (targetVersion.variableValues as Record<string, unknown>) || {},
        clauseSnapshots: draft.contract.clauseInstances.map((ci) => ({
          titleSnapshot: ci.titleSnapshot,
          renderedContent: ci.renderedContent,
        })),
      };

      const buffer =
        input.format === 'DOCX'
          ? await renderDocxBuffer(renderInput)
          : await renderPdfBuffer(renderInput);

      const ext = input.format === 'DOCX' ? 'docx' : 'pdf';
      const mimeType =
        input.format === 'DOCX'
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : 'application/pdf';
      const fileName = `${draft.contract.contractNumber}_draft_v${targetVersion.versionNumber}.${ext}`;
      const storageKey = `orgs/${organizationId}/contracts/${draft.contractId}/generated/${uuidv4()}_${fileName}`;

      const stored = await getStorageProvider().putObject({
        key: storageKey,
        body: buffer,
        contentType: mimeType,
      });

      const result = await prisma.$transaction(async (tx) => {
        let contractVersionId: string | null = null;

        if (input.saveToRepository) {
          const docTitle =
            input.documentTitle?.trim() || `${draft.contract.title} (Generated ${input.format})`;

          let repoDoc = await tx.contractDocument.findFirst({
            where: {
              organizationId,
              contractId: draft.contractId,
              title: docTitle,
              deletedAt: null,
            },
            include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
          });

          if (!repoDoc) {
            repoDoc = await tx.contractDocument.create({
              data: {
                organizationId,
                contractId: draft.contractId,
                title: docTitle,
                category: 'MAIN_AGREEMENT',
                description: `Generated from drafting workspace v${targetVersion.versionNumber}`,
                uploadedById: actorId,
              },
              include: { versions: true },
            });
          }

          const nextRepoVer = (repoDoc.versions[0]?.versionNumber ?? 0) + 1;
          const repoVersion = await tx.contractVersion.create({
            data: {
              documentId: repoDoc.id,
              versionNumber: nextRepoVer,
              fileName,
              mimeType,
              fileSize: stored.size,
              storageProvider: stored.provider,
              storageKey: stored.key,
              checksumSha256: stored.checksumSha256,
              changeSummary: `Generated ${input.format} from draft v${targetVersion.versionNumber}`,
              createdById: actorId,
            },
          });

          await tx.contractDocument.update({
            where: { id: repoDoc.id },
            data: { currentVersionId: repoVersion.id },
          });

          contractVersionId = repoVersion.id;
        }

        const record = await tx.documentGenerationRecord.create({
          data: {
            organizationId,
            jobId: job.id,
            contractVersionId,
            format: input.format,
            fileName,
            mimeType,
            fileSize: stored.size,
            storageProvider: stored.provider,
            storageKey: stored.key,
            checksumSha256: stored.checksumSha256,
          },
        });

        await tx.documentGenerationJob.update({
          where: { id: job.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });

        await auditLogService.record(
          {
            organizationId,
            actorId,
            action: 'DOCUMENT_GENERATED',
            entityType: 'ContractDraft',
            entityId: draftId,
            metadata: {
              contractId: draft.contractId,
              format: input.format,
              fileName,
              draftVersionNumber: targetVersion.versionNumber,
              savedToRepository: input.saveToRepository,
              contractVersionId,
            },
          },
          tx
        );

        return record;
      });

      await notificationsService.notifyUser({
        organizationId,
        userId: draft.contract.ownerId,
        contractId: draft.contractId,
        type: 'DOCUMENT_GENERATED',
        title: `${input.format} Contract Document Generated`,
        message: `${fileName} has been generated for "${draft.contract.title}".`,
      });

      return result;
    } catch (err) {
      await prisma.documentGenerationJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          errorMessage: err instanceof Error ? err.message : 'Generation failed',
          completedAt: new Date(),
        },
      });
      throw err;
    }
  }

  async downloadGenerationRecord(organizationId: string, recordId: string) {
    const record = await prisma.documentGenerationRecord.findFirst({
      where: { id: recordId, organizationId },
    });
    if (!record) throw AppError.notFound('Generated document record not found');
    const stream = await getStorageProvider().getObjectStream(record.storageKey);
    return { stream, record };
  }
}

export const draftingService = new DraftingService();
