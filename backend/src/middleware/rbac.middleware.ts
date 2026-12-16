import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/app-error';

export function requirePermissions(...required: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(AppError.unauthorized());
      return;
    }

    const missing = required.filter((perm) => !req.auth!.permissions.has(perm));
    if (missing.length > 0) {
      next(
        AppError.forbidden(
          `Missing required permission(s): ${missing.join(', ')}`,
          'MISSING_PERMISSION'
        )
      );
      return;
    }

    next();
  };
}
