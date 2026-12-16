import { Request, Response, NextFunction } from 'express';
import { tasksService } from './tasks.service';
import { sendSuccess } from '../../utils/api-response';

export class TasksController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, any>;
      const items = await tasksService.list(
        req.auth!.organizationId,
        req.auth!.userId,
        q
      );
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await tasksService.getById(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }

  async start(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await tasksService.startTask(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId
      );
      return sendSuccess(res, item, { message: 'Task started' });
    } catch (err) {
      next(err);
    }
  }

  async complete(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await tasksService.completeTask(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.auth!.permissions,
        req.body
      );
      return sendSuccess(res, item, { message: 'Task completed' });
    } catch (err) {
      next(err);
    }
  }

  async reassign(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await tasksService.reassignTask(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body.assignedUserId
      );
      return sendSuccess(res, item, { message: 'Task reassigned' });
    } catch (err) {
      next(err);
    }
  }

  async markOverdue(req: Request, res: Response, next: NextFunction) {
    try {
      const resData = await tasksService.markOverdueSweep(req.auth!.organizationId);
      return sendSuccess(res, resData, { message: 'Overdue task check completed' });
    } catch (err) {
      next(err);
    }
  }
}

export const tasksController = new TasksController();
