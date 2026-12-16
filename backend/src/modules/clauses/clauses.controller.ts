import { Request, Response, NextFunction } from 'express';
import { clausesService } from './clauses.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class ClausesController {
  async listCategories(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await clausesService.listCategories(req.auth!.organizationId);
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async createCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await clausesService.createCategory(req.auth!.organizationId, req.body);
      return sendCreated(res, item, 'Clause category created');
    } catch (err) {
      next(err);
    }
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, any>;
      const items = await clausesService.list(req.auth!.organizationId, q);
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await clausesService.getById(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await clausesService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, item, 'Clause created');
    } catch (err) {
      next(err);
    }
  }

  async updateDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await clausesService.updateDraftVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, item, { message: 'Clause draft updated' });
    } catch (err) {
      next(err);
    }
  }

  async createNewVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const ver = await clausesService.createNewVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body?.sourceVersionId
      );
      return sendCreated(res, ver, 'New clause draft version created');
    } catch (err) {
      next(err);
    }
  }

  async publish(req: Request, res: Response, next: NextFunction) {
    try {
      const ver = await clausesService.publishVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId
      );
      return sendSuccess(res, ver, { message: 'Clause version published' });
    } catch (err) {
      next(err);
    }
  }

  async retire(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await clausesService.retire(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId
      );
      return sendSuccess(res, item, { message: 'Clause retired' });
    } catch (err) {
      next(err);
    }
  }

  async duplicate(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await clausesService.duplicate(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId
      );
      return sendCreated(res, item, 'Clause duplicated');
    } catch (err) {
      next(err);
    }
  }

  async compare(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await clausesService.compareVersions(
        req.auth!.organizationId,
        req.params.id as string,
        String(req.query.v1 || ''),
        String(req.query.v2 || '')
      );
      return sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }
}

export const clausesController = new ClausesController();
