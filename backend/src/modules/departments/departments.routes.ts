import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { departmentsController } from './departments.controller';
import { createDepartmentSchema, updateDepartmentSchema } from './departments.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.get(
  '/',
  requirePermissions(PERMISSIONS.DEPARTMENTS_READ),
  (req, res, next) => departmentsController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.DEPARTMENTS_MANAGE),
  validate({ body: createDepartmentSchema }),
  (req, res, next) => departmentsController.create(req, res, next)
);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.DEPARTMENTS_MANAGE),
  validate({ params: idParam, body: updateDepartmentSchema }),
  (req, res, next) => departmentsController.update(req, res, next)
);

router.delete(
  '/:id',
  requirePermissions(PERMISSIONS.DEPARTMENTS_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => departmentsController.deactivate(req, res, next)
);

export default router;
