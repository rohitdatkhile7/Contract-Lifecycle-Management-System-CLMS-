import { Request, Response, NextFunction } from 'express';
import { contractsService } from './contracts.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || undefined,
  };
}

export class ContractsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, any>;
      const result = await contractsService.list(req.auth!.organizationId, {
        ...q,
        includeArchived: q.includeArchived === 'true',
      });
      return sendSuccess(res, result.items, { meta: result.meta });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const contract = await contractsService.getById(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, contract);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const contract = await contractsService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.auth!.permissions,
        req.body,
        extractMeta(req)
      );
      return sendCreated(res, contract, 'Contract created successfully');
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const contract = await contractsService.update(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body,
        extractMeta(req)
      );
      return sendSuccess(res, contract, { message: 'Contract updated successfully' });
    } catch (err) {
      next(err);
    }
  }

  async transitionStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const contract = await contractsService.transitionStatus(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions,
        req.body.status,
        req.body.reason,
        extractMeta(req)
      );
      return sendSuccess(res, contract, { message: `Contract status changed to ${req.body.status}` });
    } catch (err) {
      next(err);
    }
  }

  async archive(req: Request, res: Response, next: NextFunction) {
    try {
      const contract = await contractsService.transitionStatus(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions,
        'ARCHIVED',
        req.body?.reason,
        extractMeta(req)
      );
      return sendSuccess(res, contract, { message: 'Contract archived' });
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await contractsService.softDelete(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        extractMeta(req)
      );
      return sendSuccess(res, null, { message: 'Contract deleted' });
    } catch (err) {
      next(err);
    }
  }

  async activity(req: Request, res: Response, next: NextFunction) {
    try {
      const logs = await contractsService.getActivity(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, logs);
    } catch (err) {
      next(err);
    }
  }
}

export const contractsController = new ContractsController();
