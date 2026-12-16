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
import { documentsController } from './documents.controller';
import {
  replaceDocumentBodySchema,
  uploadDocumentBodySchema,
} from './documents.schema';

const contractIdParam = z.object({ contractId: z.string().uuid() });
const documentIdParam = z.object({ documentId: z.string().uuid() });

export const contractDocumentsRouter = Router({ mergeParams: true });
contractDocumentsRouter.use(authenticate);

contractDocumentsRouter.get(
  '/',
  requirePermissions(PERMISSIONS.DOCUMENTS_READ),
  validate({ params: contractIdParam }),
  (req, res, next) => documentsController.listByContract(req, res, next)
);

contractDocumentsRouter.post(
  '/',
  requirePermissions(PERMISSIONS.DOCUMENTS_UPLOAD),
  validate({ params: contractIdParam }),
  uploadSingleDocument,
  validateUploadedFileSignature,
  validate({ body: uploadDocumentBodySchema }),
  (req, res, next) => documentsController.uploadNew(req, res, next)
);

export const documentsRouter = Router();
documentsRouter.use(authenticate);

documentsRouter.post(
  '/:documentId/replace',
  requirePermissions(PERMISSIONS.DOCUMENTS_UPLOAD),
  validate({ params: documentIdParam }),
  uploadSingleDocument,
  validateUploadedFileSignature,
  validate({ body: replaceDocumentBodySchema }),
  (req, res, next) => documentsController.replace(req, res, next)
);

documentsRouter.get(
  '/:documentId/versions',
  requirePermissions(PERMISSIONS.DOCUMENTS_READ),
  validate({ params: documentIdParam }),
  (req, res, next) => documentsController.versions(req, res, next)
);

documentsRouter.get(
  '/:documentId/download',
  requirePermissions(PERMISSIONS.DOCUMENTS_DOWNLOAD),
  validate({ params: documentIdParam }),
  (req, res, next) => documentsController.download(req, res, next)
);

documentsRouter.delete(
  '/:documentId',
  requirePermissions(PERMISSIONS.DOCUMENTS_DELETE),
  validate({ params: documentIdParam }),
  (req, res, next) => documentsController.remove(req, res, next)
);
