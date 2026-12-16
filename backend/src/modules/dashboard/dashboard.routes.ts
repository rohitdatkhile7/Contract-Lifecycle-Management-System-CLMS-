import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { dashboardController } from './dashboard.controller';

const router = Router();
router.use(authenticate);

router.get(
  '/overview',
  requirePermissions(PERMISSIONS.DASHBOARD_READ),
  (req, res, next) => dashboardController.overview(req, res, next)
);

export default router;
