import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { contractsController } from './contracts.controller';
import {
  createContractSchema,
  listContractsQuerySchema,
  transitionStatusSchema,
  updateContractSchema,
} from './contracts.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });

router.get(
  '/',
  requirePermissions(PERMISSIONS.CONTRACTS_READ),
  validate({ query: listContractsQuerySchema }),
  (req, res, next) => contractsController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.CONTRACTS_CREATE),
  validate({ body: createContractSchema }),
  (req, res, next) => contractsController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.CONTRACTS_READ),
  validate({ params: idParam }),
  (req, res, next) => contractsController.getById(req, res, next)
);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.CONTRACTS_UPDATE),
  validate({ params: idParam, body: updateContractSchema }),
  (req, res, next) => contractsController.update(req, res, next)
);

router.patch(
  '/:id/status',
  validate({ params: idParam, body: transitionStatusSchema }),
  (req, res, next) => contractsController.transitionStatus(req, res, next)
);

router.post(
  '/:id/archive',
  requirePermissions(PERMISSIONS.CONTRACTS_ARCHIVE),
  validate({ params: idParam }),
  (req, res, next) => contractsController.archive(req, res, next)
);

router.delete(
  '/:id',
  requirePermissions(PERMISSIONS.CONTRACTS_DELETE),
  validate({ params: idParam }),
  (req, res, next) => contractsController.remove(req, res, next)
);

router.get(
  '/:id/activity',
  requirePermissions(PERMISSIONS.CONTRACTS_READ),
  validate({ params: idParam }),
  (req, res, next) => contractsController.activity(req, res, next)
);

export default router;
