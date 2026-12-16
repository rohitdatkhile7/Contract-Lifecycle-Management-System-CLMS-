import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { organizationsController } from './organizations.controller';
import {
  updateOrganizationSchema,
  updateOrganizationSettingsSchema,
} from './organizations.schema';

const router = Router();
router.use(authenticate);

router.get(
  '/current',
  requirePermissions(PERMISSIONS.ORGANIZATIONS_READ),
  (req, res, next) => organizationsController.getCurrent(req, res, next)
);

router.patch(
  '/current',
  requirePermissions(PERMISSIONS.ORGANIZATIONS_UPDATE),
  validate({ body: updateOrganizationSchema }),
  (req, res, next) => organizationsController.updateCurrent(req, res, next)
);

router.patch(
  '/current/settings',
  requirePermissions(PERMISSIONS.ORGANIZATIONS_UPDATE),
  validate({ body: updateOrganizationSettingsSchema }),
  (req, res, next) => organizationsController.updateSettings(req, res, next)
);

export default router;
