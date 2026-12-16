import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { notificationsController } from './notifications.controller';
import { listNotificationsSchema, updatePreferencesSchema } from './notifications.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.get(
  '/',
  validate({ query: listNotificationsSchema }),
  (req, res, next) => notificationsController.list(req, res, next)
);

router.patch('/read-all', (req, res, next) =>
  notificationsController.markAllAsRead(req, res, next)
);

router.patch(
  '/:id/read',
  validate({ params: idParam }),
  (req, res, next) => notificationsController.markAsRead(req, res, next)
);

router.get('/preferences', (req, res, next) =>
  notificationsController.getPreferences(req, res, next)
);

router.patch(
  '/preferences',
  validate({ body: updatePreferencesSchema }),
  (req, res, next) => notificationsController.updatePreferences(req, res, next)
);

router.post(
  '/run-expiration-check',
  requirePermissions(PERMISSIONS.ORGANIZATIONS_UPDATE),
  (req, res, next) => notificationsController.runExpirationCheck(req, res, next)
);

export default router;
