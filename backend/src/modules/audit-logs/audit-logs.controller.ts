import { Request, Response, NextFunction } from 'express';
import { auditLogService } from './audit-logs.service';
import { sendSuccess } from '../../utils/api-response';

export class AuditLogsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.validatedQuery || req.query) as Record<string, string | undefined>;
      const result = await auditLogService.list(req.auth!.organizationId, {
        page: q.page ? Number(q.page) : undefined,
        limit: q.limit ? Number(q.limit) : undefined,
        action: q.action,
        entityType: q.entityType,
        entityId: q.entityId,
        actorId: q.actorId,
        from: q.from,
        to: q.to,
      });

      return sendSuccess(res, result.items, { meta: result.meta });
    } catch (err) {
      next(err);
    }
  }
}

export const auditLogsController = new AuditLogsController();
