import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { DocumentCategory } from '@prisma/client';
import { prisma } from '../../config/database';
import { getStorageProvider } from '../../storage/storage.factory';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

function sanitizeFileName(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 180) || 'document';
}

export class DocumentsService {
  async listByContract(organizationId: string, contractId: string) {
    const contract = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!contract) throw AppError.notFound('Contract not found');

    return prisma.contractDocument.findMany({
      where: { organizationId, contractId, deletedAt: null },
      include: {
        uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        versions: {
          include: {
            createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
          orderBy: { versionNumber: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async uploadNew(
    organizationId: string,
    contractId: string,
    actorId: string,
    file: Express.Multer.File,
    input: {
      title?: string;
      category: DocumentCategory;
      description?: string;
      changeSummary?: string;
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const contract = await prisma.contract.findFirst({
      where: { id: contractId, organizationId, deletedAt: null },
    });
    if (!contract) throw AppError.notFound('Contract not found');

    const settings = await prisma.organizationSettings.findUnique({
      where: { organizationId },
    });
    if (settings) {
      if (file.size > settings.maxFileSizeMb * 1024 * 1024) {
        throw AppError.badRequest(
          `File exceeds organization limit of ${settings.maxFileSizeMb}MB`,
          'FILE_TOO_LARGE'
        );
      }
      if (
        Array.isArray(settings.allowedMimeTypes) &&
        settings.allowedMimeTypes.length > 0 &&
        !settings.allowedMimeTypes.includes(file.mimetype)
      ) {
        throw AppError.badRequest('File MIME type is disabled by organization policy');
      }
    }

    const safeName = sanitizeFileName(file.originalname);
    const storageKey = `orgs/${organizationId}/contracts/${contractId}/${uuidv4()}_${safeName}`;
    const storage = getStorageProvider();

    const stored = await storage.putObject({
      key: storageKey,
      body: file.buffer,
      contentType: file.mimetype,
    });

    try {
      return await prisma.$transaction(async (tx) => {
        const doc = await tx.contractDocument.create({
          data: {
            organizationId,
            contractId,
            title: input.title?.trim() || path.basename(file.originalname),
            category: input.category,
            description: input.description,
            uploadedById: actorId,
          },
        });

        const version = await tx.contractVersion.create({
          data: {
            documentId: doc.id,
            versionNumber: 1,
            fileName: safeName,
            mimeType: file.mimetype,
            fileSize: stored.size,
            storageProvider: stored.provider,
            storageKey: stored.key,
            checksumSha256: stored.checksumSha256,
            changeSummary: input.changeSummary || 'Initial upload',
            createdById: actorId,
          },
        });

        const updatedDoc = await tx.contractDocument.update({
          where: { id: doc.id },
          data: { currentVersionId: version.id },
          include: {
            uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
            versions: {
              include: {
                createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
              },
              orderBy: { versionNumber: 'desc' },
            },
          },
        });

        await auditLogService.record(
          {
            organizationId,
            actorId,
            action: 'DOCUMENT_UPLOADED',
            entityType: 'ContractDocument',
            entityId: doc.id,
            metadata: {
              contractId,
              contractNumber: contract.contractNumber,
              fileName: safeName,
              versionNumber: 1,
              fileSize: stored.size,
            },
            ipAddress: meta?.ipAddress,
            userAgent: meta?.userAgent,
          },
          tx
        );

        return updatedDoc;
      });
    } catch (err) {
      await storage.deleteObject(stored.key).catch(() => {});
      throw err;
    }
  }

  async replaceDocument(
    organizationId: string,
    documentId: string,
    actorId: string,
    file: Express.Multer.File,
    input: { changeSummary?: string; title?: string },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const doc = await prisma.contractDocument.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
      include: {
        contract: { select: { id: true, contractNumber: true } },
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    if (!doc) throw AppError.notFound('Document not found');

    const nextVersionNumber = (doc.versions[0]?.versionNumber ?? 0) + 1;
    const safeName = sanitizeFileName(file.originalname);
    const storageKey = `orgs/${organizationId}/contracts/${doc.contractId}/${uuidv4()}_${safeName}`;
    const storage = getStorageProvider();

    const stored = await storage.putObject({
      key: storageKey,
      body: file.buffer,
      contentType: file.mimetype,
    });

    try {
      return await prisma.$transaction(async (tx) => {
        const version = await tx.contractVersion.create({
          data: {
            documentId: doc.id,
            versionNumber: nextVersionNumber,
            fileName: safeName,
            mimeType: file.mimetype,
            fileSize: stored.size,
            storageProvider: stored.provider,
            storageKey: stored.key,
            checksumSha256: stored.checksumSha256,
            changeSummary: input.changeSummary || `Version ${nextVersionNumber} replacement`,
            createdById: actorId,
          },
        });

        const updatedDoc = await tx.contractDocument.update({
          where: { id: doc.id },
          data: {
            currentVersionId: version.id,
            ...(input.title ? { title: input.title.trim() } : {}),
          },
          include: {
            uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
            versions: {
              include: {
                createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
              },
              orderBy: { versionNumber: 'desc' },
            },
          },
        });

        await auditLogService.record(
          {
            organizationId,
            actorId,
            action: 'DOCUMENT_REPLACED',
            entityType: 'ContractDocument',
            entityId: doc.id,
            metadata: {
              contractId: doc.contractId,
              contractNumber: doc.contract.contractNumber,
              fileName: safeName,
              versionNumber: nextVersionNumber,
              changeSummary: version.changeSummary,
            },
            ipAddress: meta?.ipAddress,
            userAgent: meta?.userAgent,
          },
          tx
        );

        return updatedDoc;
      });
    } catch (err) {
      await storage.deleteObject(stored.key).catch(() => {});
      throw err;
    }
  }

  async listVersions(organizationId: string, documentId: string) {
    const doc = await prisma.contractDocument.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
    });
    if (!doc) throw AppError.notFound('Document not found');

    return prisma.contractVersion.findMany({
      where: { documentId },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { versionNumber: 'desc' },
    });
  }

  async getDownloadStream(
    organizationId: string,
    documentId: string,
    actorId: string,
    versionId?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const doc = await prisma.contractDocument.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
      include: { versions: true },
    });
    if (!doc) throw AppError.notFound('Document not found');

    const targetVersionId = versionId || doc.currentVersionId;
    const version = doc.versions.find((v) => v.id === targetVersionId) || doc.versions[0];
    if (!version) throw AppError.notFound('Document version not found');

    const storage = getStorageProvider();
    const stream = await storage.getObjectStream(version.storageKey);

    await auditLogService.record({
      organizationId,
      actorId,
      action: 'DOCUMENT_DOWNLOADED',
      entityType: 'ContractDocument',
      entityId: doc.id,
      metadata: {
        versionId: version.id,
        versionNumber: version.versionNumber,
        fileName: version.fileName,
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      stream,
      fileName: version.fileName,
      mimeType: version.mimeType,
      fileSize: version.fileSize,
    };
  }

  async softDelete(
    organizationId: string,
    documentId: string,
    actorId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const doc = await prisma.contractDocument.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
    });
    if (!doc) throw AppError.notFound('Document not found');

    await prisma.$transaction(async (tx) => {
      await tx.contractDocument.update({
        where: { id: documentId },
        data: { deletedAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'DOCUMENT_DELETED',
          entityType: 'ContractDocument',
          entityId: documentId,
          metadata: { title: doc.title, contractId: doc.contractId },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );
    });
  }
}

export const documentsService = new DocumentsService();
