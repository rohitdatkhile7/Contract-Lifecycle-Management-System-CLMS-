import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { contractTypesController } from './contract-types.controller';
import {
  createContractTypeSchema,
  createCustomFieldSchema,
  updateContractTypeSchema,
  updateCustomFieldSchema,
} from './contract-types.schema';

const idParam = z.object({ id: z.string().uuid() });

export const contractTypesRouter = Router();
contractTypesRouter.use(authenticate);

contractTypesRouter.get(
  '/',
  requirePermissions(PERMISSIONS.CONTRACTS_READ),
  (req, res, next) => contractTypesController.listTypes(req, res, next)
);

contractTypesRouter.post(
  '/',
  requirePermissions(PERMISSIONS.CONTRACTS_CONFIGURE),
  validate({ body: createContractTypeSchema }),
  (req, res, next) => contractTypesController.createType(req, res, next)
);

contractTypesRouter.patch(
  '/:id',
  requirePermissions(PERMISSIONS.CONTRACTS_CONFIGURE),
  validate({ params: idParam, body: updateContractTypeSchema }),
  (req, res, next) => contractTypesController.updateType(req, res, next)
);

export const customFieldsRouter = Router();
customFieldsRouter.use(authenticate);

customFieldsRouter.get(
  '/',
  requirePermissions(PERMISSIONS.CONTRACTS_READ),
  (req, res, next) => contractTypesController.listCustomFields(req, res, next)
);

customFieldsRouter.post(
  '/',
  requirePermissions(PERMISSIONS.CONTRACTS_CONFIGURE),
  validate({ body: createCustomFieldSchema }),
  (req, res, next) => contractTypesController.createCustomField(req, res, next)
);

customFieldsRouter.patch(
  '/:id',
  requirePermissions(PERMISSIONS.CONTRACTS_CONFIGURE),
  validate({ params: idParam, body: updateCustomFieldSchema }),
  (req, res, next) => contractTypesController.updateCustomField(req, res, next)
);
