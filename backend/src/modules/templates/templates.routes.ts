import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { templatesController } from './templates.controller';
import {
  createTemplateSchema,
  templatePreviewSchema,
  templateStatusSchema,
  updateTemplateVersionSchema,
} from './templates.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });
const versionParam = z.object({ id: z.string().uuid(), versionId: z.string().uuid() });

router.get(
  '/variables/catalog',
  requirePermissions(PERMISSIONS.TEMPLATES_READ),
  (req, res) => templatesController.variableCatalog(req, res)
);

router.get(
  '/',
  requirePermissions(PERMISSIONS.TEMPLATES_READ),
  (req, res, next) => templatesController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.TEMPLATES_MANAGE),
  validate({ body: createTemplateSchema }),
  (req, res, next) => templatesController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.TEMPLATES_READ),
  validate({ params: idParam }),
  (req, res, next) => templatesController.getById(req, res, next)
);

router.post(
  '/:id/duplicate',
  requirePermissions(PERMISSIONS.TEMPLATES_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => templatesController.duplicate(req, res, next)
);

router.patch(
  '/:id/versions/:versionId',
  requirePermissions(PERMISSIONS.TEMPLATES_MANAGE),
  validate({ params: versionParam, body: updateTemplateVersionSchema }),
  (req, res, next) => templatesController.updateDraft(req, res, next)
);

router.post(
  '/:id/versions',
  requirePermissions(PERMISSIONS.TEMPLATES_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => templatesController.createNewDraft(req, res, next)
);

router.post(
  '/:id/versions/:versionId/status',
  requirePermissions(PERMISSIONS.TEMPLATES_PUBLISH),
  validate({ params: versionParam, body: templateStatusSchema }),
  (req, res, next) => templatesController.transitionStatus(req, res, next)
);

router.post(
  '/:id/versions/:versionId/restore',
  requirePermissions(PERMISSIONS.TEMPLATES_MANAGE),
  validate({ params: versionParam }),
  (req, res, next) => {
    req.body = { sourceVersionId: req.params.versionId };
    return templatesController.createNewDraft(req, res, next);
  }
);

router.post(
  '/:id/versions/:versionId/preview',
  requirePermissions(PERMISSIONS.TEMPLATES_READ),
  validate({ params: versionParam, body: templatePreviewSchema }),
  (req, res, next) => templatesController.preview(req, res, next)
);

export default router;
