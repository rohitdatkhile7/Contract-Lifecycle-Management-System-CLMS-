import { Request, Response, NextFunction } from 'express';
import { departmentsService } from './departments.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class DepartmentsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const items = await departmentsService.list(req.auth!.organizationId, includeInactive);
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const dept = await departmentsService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendCreated(res, dept, 'Department created');
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const dept = await departmentsService.update(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, dept, { message: 'Department updated' });
    } catch (err) {
      next(err);
    }
  }

  async deactivate(req: Request, res: Response, next: NextFunction) {
    try {
      await departmentsService.deactivate(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, null, { message: 'Department deactivated' });
    } catch (err) {
      next(err);
    }
  }
}

export const departmentsController = new DepartmentsController();
