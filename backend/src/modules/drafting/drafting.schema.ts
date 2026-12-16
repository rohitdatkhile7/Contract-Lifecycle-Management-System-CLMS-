import { z } from 'zod';
import { DocumentOutputFormat } from '@prisma/client';

export const initializeDraftSchema = z.object({
  templateVersionId: z.string().uuid().optional(),
  variableOverrides: z.record(z.any()).default({}),
  title: z.string().min(2).max(250).optional(),
});

export const saveDraftSchema = z.object({
  contentJson: z.record(z.any()),
  variableValues: z.record(z.any()).optional(),
  headerText: z.string().max(300).nullable().optional(),
  footerText: z.string().max(300).nullable().optional(),
  changeSummary: z.string().max(500).optional(),
  createNewVersion: z.boolean().default(true),
});

export const insertClauseSchema = z.object({
  clauseId: z.string().uuid(),
  clauseVersionId: z.string().uuid().optional(),
  displayOrder: z.number().int().min(0).optional(),
});

export const replaceClauseSchema = z.object({
  clauseId: z.string().uuid(),
  clauseVersionId: z.string().uuid().optional(),
});

export const reorderClausesSchema = z.object({
  instanceIds: z.array(z.string().uuid()).min(1),
});

export const generateDocumentSchema = z.object({
  format: z.nativeEnum(DocumentOutputFormat),
  draftVersionId: z.string().uuid().optional(),
  saveToRepository: z.boolean().default(true),
  documentTitle: z.string().max(250).optional(),
});
