import { Request, Response, NextFunction } from 'express';
import { counterpartiesService } from './counterparties.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class CounterpartiesController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, any>;
      const result = await counterpartiesService.list(req.auth!.organizationId, {
        page: q.page ? Number(q.page) : undefined,
        limit: q.limit ? Number(q.limit) : undefined,
        q: q.q,
        type: q.type,
        status: q.status,
      });
      return sendSuccess(res, result.items, { meta: result.meta });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await counterpartiesService.getById(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await counterpartiesService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendCreated(res, item, 'Counterparty registered');
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await counterpartiesService.update(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, item, { message: 'Counterparty updated' });
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await counterpartiesService.remove(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, null, { message: 'Counterparty deleted' });
    } catch (err) {
      next(err);
    }
  }
}

export const counterpartiesController = new CounterpartiesController();
