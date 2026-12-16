import { z } from 'zod';

export const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  legalName: z.string().max(250).nullable().optional(),
  logoUrl: z.string().url().max(500).nullable().or(z.literal('')).optional(),
  industry: z.string().max(120).nullable().optional(),
  website: z.string().url().max(300).nullable().or(z.literal('')).optional(),
  taxId: z.string().max(100).nullable().optional(),
  address: z.string().max(1000).nullable().optional(),
  phone: z.string().max(50).nullable().optional(),
  email: z.string().email().max(200).nullable().or(z.literal('')).optional(),
  timezone: z.string().min(2).max(80).optional(),
  defaultCurrency: z.string().length(3).optional(),
});

export const updateOrganizationSettingsSchema = z.object({
  contractNumberPrefix: z.string().min(2).max(20).regex(/^[A-Z0-9-]+$/).optional(),
  reminderIntervals: z.array(z.number().int().min(1).max(365)).min(1).max(10).optional(),
  maxFileSizeMb: z.number().int().min(1).max(100).optional(),
  allowedMimeTypes: z.array(z.string().min(3)).min(1).optional(),
  requireTwoFactor: z.boolean().optional(),
});
