import { Request, Response, NextFunction } from 'express';
import { requestsService } from './requests.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class RequestsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, any>;
      const result = await requestsService.list(
        req.auth!.organizationId,
        req.auth!.userId,
        req.auth!.permissions,
        {
          page: q.page ? Number(q.page) : undefined,
          limit: q.limit ? Number(q.limit) : undefined,
          q: q.q,
          status: q.status,
          contractTypeId: q.contractTypeId,
          mine: q.mine === 'true',
        }
      );
      return sendSuccess(res, result.items, { meta: result.meta });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await requestsService.getById(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions
      );
      return sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await requestsService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.auth!.permissions,
        req.body
      );
      return sendCreated(res, item, 'Contract request created');
    } catch (err) {
      next(err);
    }
  }

  async updateDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await requestsService.updateDraft(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions,
        req.body
      );
      return sendSuccess(res, item, { message: 'Request draft saved' });
    } catch (err) {
      next(err);
    }
  }

  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await requestsService.submit(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions,
        req.body
      );
      return sendSuccess(res, item, { message: 'Contract request submitted' });
    } catch (err) {
      next(err);
    }
  }

  async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await requestsService.cancel(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions
      );
      return sendSuccess(res, item, { message: 'Contract request cancelled' });
    } catch (err) {
      next(err);
    }
  }

  async reject(req: Request, res: Response, next: NextFunction) {
    try {
      await requestsService.reject(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body.reason
      );
      return sendSuccess(res, null, { message: 'Contract request rejected' });
    } catch (err) {
      next(err);
    }
  }

  async addAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const att = await requestsService.addAttachment(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.file!
      );
      return sendCreated(res, att, 'Attachment uploaded');
    } catch (err) {
      next(err);
    }
  }

  async downloadAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const { stream, att } = await requestsService.downloadAttachment(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.attachmentId as string
      );
      res.setHeader('Content-Type', att.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${att.fileName}"`);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  }
}

export const requestsController = new RequestsController();
