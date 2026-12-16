import { Request, Response, NextFunction } from 'express';
import { rolesService } from './roles.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class RolesController {
  async listPermissions(_req: Request, res: Response, next: NextFunction) {
    try {
      const permissions = await rolesService.listPermissions();
      return sendSuccess(res, permissions);
    } catch (err) {
      next(err);
    }
  }

  async listRoles(req: Request, res: Response, next: NextFunction) {
    try {
      const roles = await rolesService.listRoles(req.auth!.organizationId);
      return sendSuccess(res, roles);
    } catch (err) {
      next(err);
    }
  }

  async createRole(req: Request, res: Response, next: NextFunction) {
    try {
      const role = await rolesService.createRole(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendCreated(res, role, 'Role created');
    } catch (err) {
      next(err);
    }
  }

  async updateRole(req: Request, res: Response, next: NextFunction) {
    try {
      const role = await rolesService.updateRole(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, role, { message: 'Role updated' });
    } catch (err) {
      next(err);
    }
  }

  async deleteRole(req: Request, res: Response, next: NextFunction) {
    try {
      await rolesService.deleteRole(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        { ipAddress: req.ip, userAgent: req.get('user-agent') || undefined }
      );
      return sendSuccess(res, null, { message: 'Role deleted' });
    } catch (err) {
      next(err);
    }
  }
}

export const rolesController = new RolesController();
