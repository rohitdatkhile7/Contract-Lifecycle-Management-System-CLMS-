import { Request, Response, NextFunction } from 'express';
import { usersService } from './users.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class UsersController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, string | undefined>;
      const result = await usersService.list(req.auth!.organizationId, {
        page: q.page ? Number(q.page) : undefined,
        limit: q.limit ? Number(q.limit) : undefined,
        q: q.q,
        departmentId: q.departmentId,
        roleId: q.roleId,
        isActive: q.isActive,
      });
      return sendSuccess(res, result.items, { meta: result.meta });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.getById(req.auth!.organizationId, req.params.id as string);
      return sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendCreated(res, user, 'User created successfully');
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.update(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, user, { message: 'User updated successfully' });
    } catch (err) {
      next(err);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.updateStatus(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body.isActive,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, user, {
        message: req.body.isActive ? 'User activated' : 'User deactivated',
      });
    } catch (err) {
      next(err);
    }
  }

  async activity(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await usersService.getActivity(
        req.auth!.organizationId,
        req.params.id as string,
        req.query.page ? Number(req.query.page) : undefined,
        req.query.limit ? Number(req.query.limit) : undefined
      );
      return sendSuccess(res, result.items, { meta: result.meta });
    } catch (err) {
      next(err);
    }
  }

  async updateOwnProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.updateOwnProfile(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, user, { message: 'Profile updated' });
    } catch (err) {
      next(err);
    }
  }

  async changeOwnPassword(req: Request, res: Response, next: NextFunction) {
    try {
      await usersService.changeOwnPassword(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, null, { message: 'Password updated' });
    } catch (err) {
      next(err);
    }
  }
}

export const usersController = new UsersController();
