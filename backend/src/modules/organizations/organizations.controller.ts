import { Request, Response, NextFunction } from 'express';
import { organizationsService } from './organizations.service';
import { sendSuccess } from '../../utils/api-response';

export class OrganizationsController {
  async getCurrent(req: Request, res: Response, next: NextFunction) {
    try {
      const org = await organizationsService.getCurrent(req.auth!.organizationId);
      return sendSuccess(res, org);
    } catch (err) {
      next(err);
    }
  }

  async updateCurrent(req: Request, res: Response, next: NextFunction) {
    try {
      const org = await organizationsService.updateCurrent(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, org, { message: 'Organization profile updated' });
    } catch (err) {
      next(err);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await organizationsService.updateSettings(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, settings, { message: 'Organization settings updated' });
    } catch (err) {
      next(err);
    }
  }
}

export const organizationsController = new OrganizationsController();
