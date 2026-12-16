import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { usersController } from './users.controller';
import {
  changeOwnPasswordSchema,
  createUserSchema,
  listUsersQuerySchema,
  updateOwnProfileSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from './users.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.patch(
  '/me/profile',
  validate({ body: updateOwnProfileSchema }),
  (req, res, next) => usersController.updateOwnProfile(req, res, next)
);

router.patch(
  '/me/password',
  validate({ body: changeOwnPasswordSchema }),
  (req, res, next) => usersController.changeOwnPassword(req, res, next)
);

router.get(
  '/',
  requirePermissions(PERMISSIONS.USERS_READ),
  validate({ query: listUsersQuerySchema }),
  (req, res, next) => usersController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.USERS_MANAGE),
  validate({ body: createUserSchema }),
  (req, res, next) => usersController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.USERS_READ),
  validate({ params: idParam }),
  (req, res, next) => usersController.getById(req, res, next)
);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.USERS_MANAGE),
  validate({ params: idParam, body: updateUserSchema }),
  (req, res, next) => usersController.update(req, res, next)
);

router.patch(
  '/:id/status',
  requirePermissions(PERMISSIONS.USERS_MANAGE),
  validate({ params: idParam, body: updateUserStatusSchema }),
  (req, res, next) => usersController.updateStatus(req, res, next)
);

router.get(
  '/:id/activity',
  requirePermissions(PERMISSIONS.USERS_READ),
  validate({ params: idParam }),
  (req, res, next) => usersController.activity(req, res, next)
);

export default router;
