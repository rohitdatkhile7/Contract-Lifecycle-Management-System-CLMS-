import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { auditLogsController } from './audit-logs.controller';

const router = Router();

const listAuditSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  actorId: z.string().uuid().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

router.use(authenticate);

/**
 * @openapi
 * /audit-logs:
 *   get:
 *     tags: [Audit Logs]
 *     summary: Query immutable organization audit logs
 */
router.get(
  '/',
  requirePermissions(PERMISSIONS.AUDIT_READ),
  validate({ query: listAuditSchema }),
  (req, res, next) => auditLogsController.list(req, res, next)
);

export default router;
