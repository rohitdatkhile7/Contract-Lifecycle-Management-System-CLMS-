import { Request, Response, NextFunction } from 'express';
import { draftingService } from './drafting.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class DraftingController {
  async getWorkspace(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await draftingService.getWorkspace(
        req.auth!.organizationId,
        req.params.contractId as string
      );
      return sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }

  async initialize(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await draftingService.initializeDraft(
        req.auth!.organizationId,
        req.params.contractId as string,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, data, 'Contract draft initialized');
    } catch (err) {
      next(err);
    }
  }

  async saveDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await draftingService.saveDraft(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, data, { message: 'Draft saved' });
    } catch (err) {
      next(err);
    }
  }

  async restoreVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await draftingService.restoreVersion(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.params.versionId as string,
        req.auth!.userId
      );
      return sendSuccess(res, data, { message: 'Draft version restored' });
    } catch (err) {
      next(err);
    }
  }

  async compare(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await draftingService.compareVersions(
        req.auth!.organizationId,
        req.params.draftId as string,
        String(req.query.v1 || ''),
        String(req.query.v2 || '')
      );
      return sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }

  async insertClause(req: Request, res: Response, next: NextFunction) {
    try {
      const instance = await draftingService.insertClause(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, instance, 'Clause inserted');
    } catch (err) {
      next(err);
    }
  }

  async replaceClause(req: Request, res: Response, next: NextFunction) {
    try {
      const instance = await draftingService.replaceClause(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.params.instanceId as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, instance, { message: 'Clause replaced' });
    } catch (err) {
      next(err);
    }
  }

  async removeClause(req: Request, res: Response, next: NextFunction) {
    try {
      await draftingService.removeClause(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.params.instanceId as string,
        req.auth!.userId
      );
      return sendSuccess(res, null, { message: 'Clause removed' });
    } catch (err) {
      next(err);
    }
  }

  async reorderClauses(req: Request, res: Response, next: NextFunction) {
    try {
      await draftingService.reorderClauses(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.body.instanceIds
      );
      return sendSuccess(res, null, { message: 'Clauses reordered' });
    } catch (err) {
      next(err);
    }
  }

  async generate(req: Request, res: Response, next: NextFunction) {
    try {
      const record = await draftingService.generateDocument(
        req.auth!.organizationId,
        req.params.draftId as string,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, record, `${req.body.format} document generated`);
    } catch (err) {
      next(err);
    }
  }

  async downloadRecord(req: Request, res: Response, next: NextFunction) {
    try {
      const { stream, record } = await draftingService.downloadGenerationRecord(
        req.auth!.organizationId,
        req.params.recordId as string
      );
      res.setHeader('Content-Type', record.mimeType);
      res.setHeader('Content-Length', String(record.fileSize));
      res.setHeader('Content-Disposition', `attachment; filename="${record.fileName}"`);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  }
}

export const draftingController = new DraftingController();
