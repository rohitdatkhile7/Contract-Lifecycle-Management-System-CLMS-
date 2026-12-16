import { z } from 'zod';
import { CustomFieldType } from '@prisma/client';

export const createContractTypeSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(50).regex(/^[A-Z0-9_-]+$/),
  category: z.string().min(2).max(80).default('COMMERCIAL'),
  description: z.string().max(1000).optional(),
  defaultTemplateId: z.string().uuid().nullable().optional(),
  defaultFormId: z.string().uuid().nullable().optional(),
  defaultWorkflowId: z.string().uuid().nullable().optional(),
  defaultClauseIds: z.array(z.string().uuid()).default([]),
  requiredMetadataFields: z.array(z.string()).default([]),
  allowedDepartmentIds: z.array(z.string().uuid()).default([]),
  allowedRoleIds: z.array(z.string().uuid()).default([]),
});

export const updateContractTypeSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  category: z.string().min(2).max(80).optional(),
  description: z.string().max(1000).nullable().optional(),
  defaultTemplateId: z.string().uuid().nullable().optional(),
  defaultFormId: z.string().uuid().nullable().optional(),
  defaultWorkflowId: z.string().uuid().nullable().optional(),
  defaultClauseIds: z.array(z.string().uuid()).optional(),
  requiredMetadataFields: z.array(z.string()).optional(),
  allowedDepartmentIds: z.array(z.string().uuid()).optional(),
  allowedRoleIds: z.array(z.string().uuid()).optional(),
  isActive: z.boolean().optional(),
});

export const createCustomFieldSchema = z.object({
  fieldKey: z.string().min(2).max(80).regex(/^[a-z][a-z0-9_]*$/, 'Must be snake_case'),
  label: z.string().min(1).max(120),
  fieldType: z.nativeEnum(CustomFieldType).default('TEXT'),
  options: z.array(z.string()).optional(),
  isRequired: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

export const updateCustomFieldSchema = z.object({
  label: z.string().min(1).max(120).optional(),
  options: z.array(z.string()).nullable().optional(),
  isRequired: z.boolean().optional(),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().min(0).optional(),
});
