import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || undefined,
  };
}

export class AuthController {
  async registerOrganization(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.registerOrganization(req.body, extractMeta(req));
      return sendCreated(res, result, 'Organization registered successfully');
    } catch (err) {
      next(err);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body, extractMeta(req));
      return sendSuccess(res, result, { message: 'Logged in successfully' });
    } catch (err) {
      next(err);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.refresh(req.body.refreshToken, extractMeta(req));
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      await authService.logout(
        req.auth!.sessionId,
        req.auth!.userId,
        req.auth!.organizationId,
        extractMeta(req)
      );
      return sendSuccess(res, null, { message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  }

  async logoutAll(req: Request, res: Response, next: NextFunction) {
    try {
      await authService.logoutAll(
        req.auth!.userId,
        req.auth!.organizationId,
        extractMeta(req)
      );
      return sendSuccess(res, null, { message: 'All sessions revoked' });
    } catch (err) {
      next(err);
    }
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.forgotPassword(req.body, extractMeta(req));
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      await authService.resetPassword(req.body, extractMeta(req));
      return sendSuccess(res, null, { message: 'Password reset successfully' });
    } catch (err) {
      next(err);
    }
  }

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.getMe(req.auth!.userId);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
}

export const authController = new AuthController();
