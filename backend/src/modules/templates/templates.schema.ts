import { z } from 'zod';
import { FormFieldType, TemplateStatus } from '@prisma/client';

export const templateFieldInputSchema = z.object({
  fieldKey: z.string().min(1).max(100),
  label: z.string().min(1).max(150),
  fieldType: z.nativeEnum(FormFieldType).default('SHORT_TEXT'),
  variablePath: z.string().min(1).max(150),
  isRequired: z.boolean().default(false),
  defaultValue: z.string().nullable().optional(),
  displayOrder: z.number().int().min(0).default(0),
  options: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
});

export const templateConditionInputSchema = z.object({
  name: z.string().min(1).max(150),
  targetBlockKey: z.string().min(1).max(120),
  ruleJson: z.record(z.any()),
  action: z.enum(['SHOW', 'HIDE']).default('SHOW'),
});

export const createTemplateSchema = z.object({
  name: z.string().min(2).max(200),
  code: z.string().min(2).max(80).regex(/^[A-Z0-9_-]+$/),
  description: z.string().max(1000).optional(),
  contractTypeId: z.string().uuid().nullable().optional(),
  contentJson: z.record(z.any()),
  headerText: z.string().max(300).nullable().optional(),
  footerText: z.string().max(300).nullable().optional(),
  clauseIds: z.array(z.string().uuid()).default([]),
  stylingConfig: z.record(z.any()).default({}),
  fields: z.array(templateFieldInputSchema).default([]),
  conditions: z.array(templateConditionInputSchema).default([]),
});

export const updateTemplateVersionSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  description: z.string().max(1000).nullable().optional(),
  contractTypeId: z.string().uuid().nullable().optional(),
  contentJson: z.record(z.any()),
  headerText: z.string().max(300).nullable().optional(),
  footerText: z.string().max(300).nullable().optional(),
  clauseIds: z.array(z.string().uuid()).default([]),
  stylingConfig: z.record(z.any()).default({}),
  changeSummary: z.string().max(500).optional(),
  fields: z.array(templateFieldInputSchema).default([]),
  conditions: z.array(templateConditionInputSchema).default([]),
});

export const templateStatusSchema = z.object({
  status: z.nativeEnum(TemplateStatus),
});

export const templatePreviewSchema = z.object({
  variables: z.record(z.any()).default({}),
});
