import multer from 'multer';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.doc']);

export const uploadSingleDocument = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        AppError.badRequest(
          'Unsupported file format. Allowed formats: PDF (.pdf), DOCX (.docx), DOC (.doc)',
          'UNSUPPORTED_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
}).single('file');

/**
 * Validates file magic bytes against declared MIME type to prevent spoofed file uploads.
 */
export function validateUploadedFileSignature(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const file = req.file;
  if (!file) {
    next(AppError.badRequest('Document file is required (form field: "file")', 'FILE_REQUIRED'));
    return;
  }

  const buf = file.buffer;
  if (buf.length < 4) {
    next(AppError.badRequest('Uploaded file is empty or corrupted', 'INVALID_FILE_SIGNATURE'));
    return;
  }

  const isPdf = buf.subarray(0, 5).toString('ascii') === '%PDF-';
  const isZipDocx = buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  const isLegacyDoc = buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;

  if (file.mimetype === 'application/pdf' && !isPdf) {
    next(AppError.badRequest('File content does not match PDF signature', 'INVALID_FILE_SIGNATURE'));
    return;
  }

  if (
    file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' &&
    !isZipDocx
  ) {
    next(AppError.badRequest('File content does not match DOCX signature', 'INVALID_FILE_SIGNATURE'));
    return;
  }

  if (file.mimetype === 'application/msword' && !isLegacyDoc && !isZipDocx) {
    next(AppError.badRequest('File content does not match DOC signature', 'INVALID_FILE_SIGNATURE'));
    return;
  }

  next();
}
