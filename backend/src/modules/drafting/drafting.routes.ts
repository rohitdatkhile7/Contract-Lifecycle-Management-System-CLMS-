import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { draftingController } from './drafting.controller';
import {
  generateDocumentSchema,
  initializeDraftSchema,
  insertClauseSchema,
  reorderClausesSchema,
  replaceClauseSchema,
  saveDraftSchema,
} from './drafting.schema';

const router = Router();
router.use(authenticate);

const contractParam = z.object({ contractId: z.string().uuid() });
const draftParam = z.object({ draftId: z.string().uuid() });
const versionParam = z.object({ draftId: z.string().uuid(), versionId: z.string().uuid() });
const instanceParam = z.object({ draftId: z.string().uuid(), instanceId: z.string().uuid() });
const recordParam = z.object({ recordId: z.string().uuid() });

router.get(
  '/contract/:contractId',
  requirePermissions(PERMISSIONS.DRAFTS_READ),
  validate({ params: contractParam }),
  (req, res, next) => draftingController.getWorkspace(req, res, next)
);

router.post(
  '/contract/:contractId/initialize',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: contractParam, body: initializeDraftSchema }),
  (req, res, next) => draftingController.initialize(req, res, next)
);

router.patch(
  '/:draftId',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: draftParam, body: saveDraftSchema }),
  (req, res, next) => draftingController.saveDraft(req, res, next)
);

router.post(
  '/:draftId/versions/:versionId/restore',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: versionParam }),
  (req, res, next) => draftingController.restoreVersion(req, res, next)
);

router.get(
  '/:draftId/compare',
  requirePermissions(PERMISSIONS.DRAFTS_READ),
  validate({ params: draftParam }),
  (req, res, next) => draftingController.compare(req, res, next)
);

router.post(
  '/:draftId/clauses',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: draftParam, body: insertClauseSchema }),
  (req, res, next) => draftingController.insertClause(req, res, next)
);

router.patch(
  '/:draftId/clauses/:instanceId/replace',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: instanceParam, body: replaceClauseSchema }),
  (req, res, next) => draftingController.replaceClause(req, res, next)
);

router.delete(
  '/:draftId/clauses/:instanceId',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: instanceParam }),
  (req, res, next) => draftingController.removeClause(req, res, next)
);

router.post(
  '/:draftId/clauses/reorder',
  requirePermissions(PERMISSIONS.DRAFTS_EDIT),
  validate({ params: draftParam, body: reorderClausesSchema }),
  (req, res, next) => draftingController.reorderClauses(req, res, next)
);

router.post(
  '/:draftId/generate',
  requirePermissions(PERMISSIONS.DRAFTS_GENERATE),
  validate({ params: draftParam, body: generateDocumentSchema }),
  (req, res, next) => draftingController.generate(req, res, next)
);

router.get(
  '/generation-records/:recordId/download',
  requirePermissions(PERMISSIONS.DRAFTS_READ),
  validate({ params: recordParam }),
  (req, res, next) => draftingController.downloadRecord(req, res, next)
);

export default router;
