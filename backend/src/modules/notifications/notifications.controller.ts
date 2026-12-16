import { Request, Response, NextFunction } from 'express';
import { notificationsService } from './notifications.service';
import { sendSuccess } from '../../utils/api-response';

export class NotificationsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, string | undefined>;
      const result = await notificationsService.listForUser(
        req.auth!.organizationId,
        req.auth!.userId,
        {
          page: q.page ? Number(q.page) : undefined,
          limit: q.limit ? Number(q.limit) : undefined,
          unreadOnly: q.unreadOnly === 'true',
        }
      );

      return res.status(200).json({
        success: true,
        data: result.items,
        unreadCount: result.unreadCount,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const notif = await notificationsService.markAsRead(
        req.auth!.organizationId,
        req.auth!.userId,
        req.params.id as string
      );
      return sendSuccess(res, notif);
    } catch (err) {
      next(err);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await notificationsService.markAllAsRead(
        req.auth!.organizationId,
        req.auth!.userId
      );
      return sendSuccess(res, result, { message: 'All notifications marked as read' });
    } catch (err) {
      next(err);
    }
  }

  async getPreferences(req: Request, res: Response, next: NextFunction) {
    try {
      const prefs = await notificationsService.getPreferences(req.auth!.userId);
      return sendSuccess(res, prefs);
    } catch (err) {
      next(err);
    }
  }

  async updatePreferences(req: Request, res: Response, next: NextFunction) {
    try {
      const prefs = await notificationsService.updatePreferences(req.auth!.userId, req.body);
      return sendSuccess(res, prefs, { message: 'Notification preferences updated' });
    } catch (err) {
      next(err);
    }
  }

  async runExpirationCheck(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await notificationsService.runExpirationReminderSweep(
        req.auth!.organizationId
      );
      return sendSuccess(res, result, { message: 'Expiration reminder check completed' });
    } catch (err) {
      next(err);
    }
  }
}

export const notificationsController = new NotificationsController();
