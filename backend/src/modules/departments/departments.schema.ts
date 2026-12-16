import { z } from 'zod';

export const createDepartmentSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(40).regex(/^[A-Z0-9_-]+$/, 'Code must be uppercase alphanumeric'),
  description: z.string().max(1000).optional(),
});

export const updateDepartmentSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  code: z.string().min(2).max(40).regex(/^[A-Z0-9_-]+$/).optional(),
  description: z.string().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
});
