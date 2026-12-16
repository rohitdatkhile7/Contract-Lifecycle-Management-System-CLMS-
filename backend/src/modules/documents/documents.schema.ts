import { z } from 'zod';
import { DocumentCategory } from '@prisma/client';

export const uploadDocumentBodySchema = z.object({
  title: z.string().min(1).max(250).optional(),
  category: z.nativeEnum(DocumentCategory).default('MAIN_AGREEMENT'),
  description: z.string().max(1000).optional(),
  changeSummary: z.string().max(500).optional(),
});

export const replaceDocumentBodySchema = z.object({
  changeSummary: z.string().max(500).optional(),
  title: z.string().min(1).max(250).optional(),
});
