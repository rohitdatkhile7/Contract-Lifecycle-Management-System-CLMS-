import { Request, Response, NextFunction } from 'express';
import { templatesService } from './templates.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class TemplatesController {
  async variableCatalog(_req: Request, res: Response) {
    return sendSuccess(res, templatesService.getVariableCatalog());
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await templatesService.list(req.auth!.organizationId, {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        contractTypeId:
          typeof req.query.contractTypeId === 'string' ? req.query.contractTypeId : undefined,
        publishedOnly: req.query.publishedOnly === 'true',
      });
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await templatesService.getById(
        req.auth!.organizationId,
        req.params.id as string
      );
      return sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await templatesService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, item, 'Document template created');
    } catch (err) {
      next(err);
    }
  }

  async updateDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await templatesService.updateDraftVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, item, { message: 'Template draft saved' });
    } catch (err) {
      next(err);
    }
  }

  async createNewDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const version = await templatesService.createNewDraftVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body?.sourceVersionId
      );
      return sendCreated(res, version, 'New draft version created');
    } catch (err) {
      next(err);
    }
  }

  async transitionStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = await templatesService.transitionStatus(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId,
        req.body.status
      );
      return sendSuccess(res, updated, { message: `Template status updated to ${req.body.status}` });
    } catch (err) {
      next(err);
    }
  }

  async duplicate(req: Request, res: Response, next: NextFunction) {
    try {
      const copy = await templatesService.duplicate(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId
      );
      return sendCreated(res, copy, 'Template duplicated');
    } catch (err) {
      next(err);
    }
  }

  async preview(req: Request, res: Response, next: NextFunction) {
    try {
      const preview = await templatesService.previewVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.body.variables || {}
      );
      return sendSuccess(res, preview);
    } catch (err) {
      next(err);
    }
  }
}

export const templatesController = new TemplatesController();
