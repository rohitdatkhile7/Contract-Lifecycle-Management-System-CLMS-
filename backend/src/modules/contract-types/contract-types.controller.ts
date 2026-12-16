import { Request, Response, NextFunction } from 'express';
import { contractTypesService } from './contract-types.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class ContractTypesController {
  async listTypes(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await contractTypesService.listTypes(
        req.auth!.organizationId,
        req.query.includeInactive === 'true'
      );
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async createType(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await contractTypesService.createType(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, item, 'Contract type created');
    } catch (err) {
      next(err);
    }
  }

  async updateType(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await contractTypesService.updateType(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, item, { message: 'Contract type updated' });
    } catch (err) {
      next(err);
    }
  }

  async listCustomFields(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await contractTypesService.listCustomFields(
        req.auth!.organizationId,
        req.query.includeInactive === 'true'
      );
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async createCustomField(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await contractTypesService.createCustomField(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, item, 'Custom metadata field created');
    } catch (err) {
      next(err);
    }
  }

  async updateCustomField(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await contractTypesService.updateCustomField(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, item, { message: 'Custom metadata field updated' });
    } catch (err) {
      next(err);
    }
  }
}

export const contractTypesController = new ContractTypesController();
