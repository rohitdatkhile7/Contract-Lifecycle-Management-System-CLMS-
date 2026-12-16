import { Request, Response, NextFunction } from 'express';
import { formsService } from './forms.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class FormsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await formsService.list(
        req.auth!.organizationId,
        req.query.includeInactive === 'true'
      );
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const form = await formsService.getById(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, form);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await formsService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, created, 'Request form created');
    } catch (err) {
      next(err);
    }
  }

  async updateDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = await formsService.updateDraftVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, updated, { message: 'Draft form updated' });
    } catch (err) {
      next(err);
    }
  }

  async publish(req: Request, res: Response, next: NextFunction) {
    try {
      const published = await formsService.publishVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId
      );
      return sendSuccess(res, published, { message: 'Form version published' });
    } catch (err) {
      next(err);
    }
  }

  async cloneToDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const version = await formsService.cloneToDraft(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body?.sourceVersionId
      );
      return sendCreated(res, version, 'Draft version ready');
    } catch (err) {
      next(err);
    }
  }

  async previewEvaluate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await formsService.evaluateSubmission(
        req.params.versionId as string,
        req.body.values || {},
        true
      );
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
}

export const formsController = new FormsController();
