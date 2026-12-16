import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { tasksController } from './tasks.controller';
import {
  completeTaskSchema,
  listTasksSchema,
  reassignTaskSchema,
} from './tasks.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.get(
  '/',
  requirePermissions(PERMISSIONS.TASKS_READ),
  validate({ query: listTasksSchema }),
  (req, res, next) => tasksController.list(req, res, next)
);

router.post(
  '/mark-overdue',
  requirePermissions(PERMISSIONS.TASKS_MANAGE),
  (req, res, next) => tasksController.markOverdue(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.TASKS_READ),
  validate({ params: idParam }),
  (req, res, next) => tasksController.getById(req, res, next)
);

router.post(
  '/:id/start',
  requirePermissions(PERMISSIONS.TASKS_MANAGE),
  validate({ params: idParam }),
  (req, res, next) => tasksController.start(req, res, next)
);

router.post(
  '/:id/complete',
  requirePermissions(PERMISSIONS.TASKS_MANAGE),
  validate({ params: idParam, body: completeTaskSchema }),
  (req, res, next) => tasksController.complete(req, res, next)
);

router.patch(
  '/:id/reassign',
  requirePermissions(PERMISSIONS.TASKS_MANAGE),
  validate({ params: idParam, body: reassignTaskSchema }),
  (req, res, next) => tasksController.reassign(req, res, next)
);

export default router;
