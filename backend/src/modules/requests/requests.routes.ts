import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermissions } from '../../middleware/rbac.middleware';
import {
  uploadSingleDocument,
  validateUploadedFileSignature,
} from '../../middleware/upload.middleware';
import { validate } from '../../middleware/validate.middleware';
import { PERMISSIONS } from '../../constants/permissions';
import { requestsController } from './requests.controller';
import {
  createRequestSchema,
  listRequestsSchema,
  rejectRequestSchema,
  submitRequestSchema,
  updateRequestSchema,
} from './requests.schema';

const router = Router();
router.use(authenticate);

const idParam = z.object({ id: z.string().uuid() });
const attParam = z.object({ id: z.string().uuid(), attachmentId: z.string().uuid() });

router.get(
  '/',
  requirePermissions(PERMISSIONS.REQUESTS_READ),
  validate({ query: listRequestsSchema }),
  (req, res, next) => requestsController.list(req, res, next)
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.REQUESTS_CREATE),
  validate({ body: createRequestSchema }),
  (req, res, next) => requestsController.create(req, res, next)
);

router.get(
  '/:id',
  requirePermissions(PERMISSIONS.REQUESTS_READ),
  validate({ params: idParam }),
  (req, res, next) => requestsController.getById(req, res, next)
);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.REQUESTS_CREATE),
  validate({ params: idParam, body: updateRequestSchema }),
  (req, res, next) => requestsController.updateDraft(req, res, next)
);

router.post(
  '/:id/submit',
  requirePermissions(PERMISSIONS.REQUESTS_CREATE),
  validate({ params: idParam, body: submitRequestSchema }),
  (req, res, next) => requestsController.submit(req, res, next)
);

router.post(
  '/:id/cancel',
  requirePermissions(PERMISSIONS.REQUESTS_CREATE),
  validate({ params: idParam }),
  (req, res, next) => requestsController.cancel(req, res, next)
);

router.post(
  '/:id/reject',
  requirePermissions(PERMISSIONS.REQUESTS_MANAGE),
  validate({ params: idParam, body: rejectRequestSchema }),
  (req, res, next) => requestsController.reject(req, res, next)
);

router.post(
  '/:id/attachments',
  requirePermissions(PERMISSIONS.REQUESTS_CREATE),
  validate({ params: idParam }),
  uploadSingleDocument,
  validateUploadedFileSignature,
  (req, res, next) => requestsController.addAttachment(req, res, next)
);

router.get(
  '/:id/attachments/:attachmentId/download',
  requirePermissions(PERMISSIONS.REQUESTS_READ),
  validate({ params: attParam }),
  (req, res, next) => requestsController.downloadAttachment(req, res, next)
);

export default router;
