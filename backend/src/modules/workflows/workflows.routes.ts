import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { workflowsController } from './workflows.controller';
import {
  createWorkflowSchema,
  startWorkflowSchema,
  updateWorkflowVersionSchema,
} from './workflows.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });
const versionParam = z.object({ id: z.string().uuid(), versionId: z.string().uuid() });
const instanceParam = z.object({ instanceId: z.string().uuid() });

router.get(
  '/instances',
  requirePermissions(PERMISSIONS.WORKFLOWS_READ),
  (req, res, next) => workflowsController.listInstances(req, res, next)
);

router.post(
  '/instances/start',
  requirePermissions(PERMISSIONS.WORKFLOWS_EXECUTE),
  validate({ body: startWorkflowSchema }),
  (req, res, next) => workflowsController.startInstance(req, res, next)
);

router.get(
  '/instances/:instanceId',
  requirePermissions(PERMISSIONS.WORKFLOWS_READ),
  validate({ params: instanceParam }),
  (req, res, next) => workflowsController.getInstance(req, res, next)
);

router.post(
  '/instances/:instanceId/retry',
  requirePermissions(PERMISSIONS.WORKFLOWS_EXECUTE),
  validate({ params: instanceParam }),
  (req, res, next) => workflowsController.retryInstance(req, res, next)
);

router.post(
  '/instances/:instanceId/cancel',
  requirePermissions(PERMISSIONS.WORKFLOWS_EXECUTE),
  validate({ params: instanceParam }),
  (req, res, next) => workflowsController.cancelInstance(req, res, next)
);

router.get(
  '/',
  requirePermissions(PERMISSIONS.WORKFLOWS_READ),
  (req, res, next) => workflowsController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.WORKFLOWS_MANAGE),
  validate({ body: createWorkflowSchema }),
  (req, res, next) => workflowsController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.WORKFLOWS_READ),
  validate({ params: idParam }),
  (req, res, next) => workflowsController.getById(req, res, next)
);

router.post(
  '/:id/duplicate',
  requirePermissions(PERMISSIONS.WORKFLOWS_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => workflowsController.duplicate(req, res, next)
);

router.patch(
  '/:id/active',
  requirePermissions(PERMISSIONS.WORKFLOWS_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => workflowsController.setActive(req, res, next)
);

router.patch(
  '/:id/versions/:versionId',
  requirePermissions(PERMISSIONS.WORKFLOWS_MANAGE),
  validate({ params: versionParam, body: updateWorkflowVersionSchema }),
  (req, res, next) => workflowsController.updateDraft(req, res, next)
);

router.post(
  '/:id/versions/:versionId/validate',
  requirePermissions(PERMISSIONS.WORKFLOWS_READ),
  validate({ params: versionParam }),
  (req, res, next) => workflowsController.validateGraph(req, res, next)
);

router.post(
  '/:id/versions/:versionId/publish',
  requirePermissions(PERMISSIONS.WORKFLOWS_PUBLISH),
  validate({ params: versionParam }),
  (req, res, next) => workflowsController.publish(req, res, next)
);

router.post(
  '/:id/versions',
  requirePermissions(PERMISSIONS.WORKFLOWS_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => workflowsController.cloneToDraft(req, res, next)
);

export default router;
