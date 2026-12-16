import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { clausesController } from './clauses.controller';
import {
  createClauseCategorySchema,
  createClauseSchema,
  listClausesSchema,
  updateClauseVersionSchema,
} from './clauses.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });
const versionParam = z.object({ id: z.string().uuid(), versionId: z.string().uuid() });

router.get(
  '/categories',
  requirePermissions(PERMISSIONS.CLAUSES_READ),
  (req, res, next) => clausesController.listCategories(req, res, next)
);

router.post(
  '/categories',
  requirePermissions(PERMISSIONS.CLAUSES_MANAGE),
  validate({ body: createClauseCategorySchema }),
  (req, res, next) => clausesController.createCategory(req, res, next)
);

router.get(
  '/',
  requirePermissions(PERMISSIONS.CLAUSES_READ),
  validate({ query: listClausesSchema }),
  (req, res, next) => clausesController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.CLAUSES_MANAGE),
  validate({ body: createClauseSchema }),
  (req, res, next) => clausesController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.CLAUSES_READ),
  validate({ params: idParam }),
  (req, res, next) => clausesController.getById(req, res, next)
);

router.get(
  '/:id/compare',
  requirePermissions(PERMISSIONS.CLAUSES_READ),
  validate({ params: idParam }),
  (req, res, next) => clausesController.compare(req, res, next)
);

router.post(
  '/:id/duplicate',
  requirePermissions(PERMISSIONS.CLAUSES_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => clausesController.duplicate(req, res, next)
);

router.patch(
  '/:id/versions/:versionId',
  requirePermissions(PERMISSIONS.CLAUSES_MANAGE),
  validate({ params: versionParam, body: updateClauseVersionSchema }),
  (req, res, next) => clausesController.updateDraft(req, res, next)
);

router.post(
  '/:id/versions',
  requirePermissions(PERMISSIONS.CLAUSES_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => clausesController.createNewVersion(req, res, next)
);

router.post(
  '/:id/versions/:versionId/publish',
  requirePermissions(PERMISSIONS.CLAUSES_PUBLISH),
  validate({ params: versionParam }),
  (req, res, next) => clausesController.publish(req, res, next)
);

router.post(
  '/:id/retire',
  requirePermissions(PERMISSIONS.CLAUSES_PUBLISH),
  validate({ params: idParam }),
  (req, res, next) => clausesController.retire(req, res, next)
);

export default router;
