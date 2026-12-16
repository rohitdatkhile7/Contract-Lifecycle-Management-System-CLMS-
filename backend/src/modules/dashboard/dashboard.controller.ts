import { Request, Response, NextFunction } from 'express';
import { dashboardService } from './dashboard.service';
import { sendSuccess } from '../../utils/api-response';

export class DashboardController {
  async overview(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await dashboardService.getOverview(req.auth!.organizationId);
      return sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }
}

export const dashboardController = new DashboardController();
