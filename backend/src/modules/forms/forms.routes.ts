import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { formsController } from './forms.controller';
import {
  createFormSchema,
  previewEvaluateSchema,
  updateFormVersionSchema,
} from './forms.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });
const versionParam = z.object({ id: z.string().uuid(), versionId: z.string().uuid() });

router.get(
  '/',
  requirePermissions(PERMISSIONS.FORMS_READ),
  (req, res, next) => formsController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.FORMS_MANAGE),
  validate({ body: createFormSchema }),
  (req, res, next) => formsController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.FORMS_READ),
  validate({ params: idParam }),
  (req, res, next) => formsController.getById(req, res, next)
);

router.patch(
  '/:id/versions/:versionId',
  requirePermissions(PERMISSIONS.FORMS_MANAGE),
  validate({ params: versionParam, body: updateFormVersionSchema }),
  (req, res, next) => formsController.updateDraft(req, res, next)
);

router.post(
  '/:id/versions/:versionId/publish',
  requirePermissions(PERMISSIONS.FORMS_PUBLISH),
  validate({ params: versionParam }),
  (req, res, next) => formsController.publish(req, res, next)
);

router.post(
  '/:id/versions',
  requirePermissions(PERMISSIONS.FORMS_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => formsController.cloneToDraft(req, res, next)
);

router.post(
  '/:id/versions/:versionId/preview-evaluate',
  requirePermissions(PERMISSIONS.FORMS_READ),
  validate({ params: versionParam, body: previewEvaluateSchema }),
  (req, res, next) => formsController.previewEvaluate(req, res, next)
);

export default router;
