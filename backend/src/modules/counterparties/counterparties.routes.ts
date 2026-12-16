import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { counterpartiesController } from './counterparties.controller';
import {
  createCounterpartySchema,
  listCounterpartiesSchema,
  updateCounterpartySchema,
} from './counterparties.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.get(
  '/',
  requirePermissions(PERMISSIONS.COUNTERPARTIES_READ),
  validate({ query: listCounterpartiesSchema }),
  (req, res, next) => counterpartiesController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.COUNTERPARTIES_CREATE),
  validate({ body: createCounterpartySchema }),
  (req, res, next) => counterpartiesController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.COUNTERPARTIES_READ),
  validate({ params: idParam }),
  (req, res, next) => counterpartiesController.getById(req, res, next)
);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.COUNTERPARTIES_UPDATE),
  validate({ params: idParam, body: updateCounterpartySchema }),
  (req, res, next) => counterpartiesController.update(req, res, next)
);

router.delete(
  '/:id',
  requirePermissions(PERMISSIONS.COUNTERPARTIES_DELETE),
  validate({ params: idParam }),
  (req, res, next) => counterpartiesController.remove(req, res, next)
);

export default router;
