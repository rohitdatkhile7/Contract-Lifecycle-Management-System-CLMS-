import { z } from 'zod';
import { FormFieldType } from '@prisma/client';

const ruleSchema: z.ZodType<any> = z.lazy(() =>
  z.union([
    z.object({
      field: z.string().min(1),
      operator: z.enum([
        'eq',
        'neq',
        'gt',
        'gte',
        'lt',
        'lte',
        'contains',
        'in',
        'not_in',
        'is_empty',
        'is_not_empty',
      ]),
      value: z.any().optional(),
    }),
    z.object({
      logic: z.enum(['AND', 'OR']),
      rules: z.array(ruleSchema),
    }),
  ])
);

export const formFieldInputSchema = z.object({
  fieldKey: z.string().min(1).max(80).regex(/^[a-z][a-z0-9_]*$/, 'Field key must be snake_case'),
  label: z.string().min(1).max(150),
  fieldType: z.nativeEnum(FormFieldType),
  description: z.string().max(1000).nullable().optional(),
  placeholder: z.string().max(250).nullable().optional(),
  isRequired: z.boolean().default(false),
  isReadOnly: z.boolean().default(false),
  defaultValue: z.string().max(1000).nullable().optional(),
  validationRules: z.record(z.any()).default({}),
  options: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  visibilityRule: ruleSchema.nullable().optional(),
  contractMapping: z.string().max(120).nullable().optional(),
  variableMapping: z.string().max(120).nullable().optional(),
  displayOrder: z.number().int().min(0).default(0),
});

export const createFormSchema = z.object({
  name: z.string().min(2).max(200),
  code: z.string().min(2).max(80).regex(/^[A-Z0-9_-]+$/),
  description: z.string().max(1000).optional(),
  fields: z.array(formFieldInputSchema).default([]),
  logicRules: z.array(z.any()).default([]),
});

export const updateFormVersionSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  description: z.string().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
  fields: z.array(formFieldInputSchema),
  logicRules: z.array(z.any()).default([]),
});

export const previewEvaluateSchema = z.object({
  values: z.record(z.any()).default({}),
});
