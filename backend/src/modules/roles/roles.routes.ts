import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { rolesController } from './roles.controller';
import { createRoleSchema, updateRoleSchema } from './roles.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.get(
  '/permissions',
  requirePermissions(PERMISSIONS.ROLES_READ),
  (req, res, next) => rolesController.listPermissions(req, res, next)
);

router.get(
  '/',
  requirePermissions(PERMISSIONS.ROLES_READ),
  (req, res, next) => rolesController.listRoles(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.ROLES_MANAGE),
  validate({ body: createRoleSchema }),
  (req, res, next) => rolesController.createRole(req, res, next)
);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.ROLES_MANAGE),
  validate({ params: idParam, body: updateRoleSchema }),
  (req, res, next) => rolesController.updateRole(req, res, next)
);

router.delete(
  '/:id',
  requirePermissions(PERMISSIONS.ROLES_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => rolesController.deleteRole(req, res, next)
);

export default router;
