import { z } from 'zod';
import { CounterpartyStatus, CounterpartyType } from '@prisma/client';

export const listCounterpartiesSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  q: z.string().optional(),
  type: z.nativeEnum(CounterpartyType).optional(),
  status: z.nativeEnum(CounterpartyStatus).optional(),
});

export const createCounterpartySchema = z.object({
  name: z.string().min(2).max(250),
  type: z.nativeEnum(CounterpartyType).default('VENDOR'),
  status: z.nativeEnum(CounterpartyStatus).default('ACTIVE'),
  contactPerson: z.string().max(150).optional(),
  email: z.string().email().max(255).optional().or(z.literal('')),
  phone: z.string().max(50).optional(),
  address: z.string().max(1000).optional(),
  taxId: z.string().max(100).optional(),
  registrationNumber: z.string().max(100).optional(),
  website: z.string().url().max(300).optional().or(z.literal('')),
  notes: z.string().max(2000).optional(),
});

export const updateCounterpartySchema = createCounterpartySchema.partial();
