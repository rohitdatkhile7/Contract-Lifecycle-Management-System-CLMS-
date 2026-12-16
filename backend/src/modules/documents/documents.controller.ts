import { Request, Response, NextFunction } from 'express';
import { documentsService } from './documents.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || undefined,
  };
}

export class DocumentsController {
  async listByContract(req: Request, res: Response, next: NextFunction) {
    try {
      const docs = await documentsService.listByContract(
        req.auth!.organizationId,
        req.params.contractId as string
      );
      return sendSuccess(res, docs);
    } catch (err) {
      next(err);
    }
  }

  async uploadNew(req: Request, res: Response, next: NextFunction) {
    try {
      const doc = await documentsService.uploadNew(
        req.auth!.organizationId,
        req.params.contractId as string,
        req.auth!.userId,
        req.file!,
        req.body,
        extractMeta(req)
      );
      return sendCreated(res, doc, 'Document uploaded successfully');
    } catch (err) {
      next(err);
    }
  }

  async replace(req: Request, res: Response, next: NextFunction) {
    try {
      const doc = await documentsService.replaceDocument(
        req.auth!.organizationId,
        req.params.documentId as string,
        req.auth!.userId,
        req.file!,
        req.body,
        extractMeta(req)
      );
      return sendSuccess(res, doc, { message: 'Document replaced with new version' });
    } catch (err) {
      next(err);
    }
  }

  async versions(req: Request, res: Response, next: NextFunction) {
    try {
      const versions = await documentsService.listVersions(
        req.auth!.organizationId,
        req.params.documentId as string
      );
      return sendSuccess(res, versions);
    } catch (err) {
      next(err);
    }
  }

  async download(req: Request, res: Response, next: NextFunction) {
    try {
      const versionId = typeof req.query.versionId === 'string' ? req.query.versionId : undefined;
      const inline = req.query.inline === 'true';

      const result = await documentsService.getDownloadStream(
        req.auth!.organizationId,
        req.params.documentId as string,
        req.auth!.userId,
        versionId,
        extractMeta(req)
      );

      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('Content-Length', String(result.fileSize));
      res.setHeader(
        'Content-Disposition',
        `${inline ? 'inline' : 'attachment'}; filename="${result.fileName}"`
      );

      result.stream.pipe(res);
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await documentsService.softDelete(
        req.auth!.organizationId,
        req.params.documentId as string,
        req.auth!.userId,
        extractMeta(req)
      );
      return sendSuccess(res, null, { message: 'Document removed' });
    } catch (err) {
      next(err);
    }
  }
}

export const documentsController = new DocumentsController();
