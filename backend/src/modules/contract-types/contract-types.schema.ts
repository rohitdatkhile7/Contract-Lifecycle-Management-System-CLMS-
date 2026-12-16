import { z } from 'zod';
import { CustomFieldType } from '@prisma/client';

export const createContractTypeSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(50).regex(/^[A-Z0-9_-]+$/),
  description: z.string().max(1000).optional(),
});

export const updateContractTypeSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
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
