import { z } from 'zod';
import { ContractPriority, ContractRequestStatus } from '@prisma/client';

export const listRequestsSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  q: z.string().optional(),
  status: z.nativeEnum(ContractRequestStatus).optional(),
  contractTypeId: z.string().uuid().optional(),
  mine: z.enum(['true', 'false']).optional(),
});

export const createRequestSchema = z.object({
  title: z.string().min(2).max(300),
  description: z.string().max(5000).optional(),
  contractTypeId: z.string().uuid(),
  formVersionId: z.string().uuid().optional(),
  counterpartyId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  assignedOwnerId: z.string().uuid().nullable().optional(),
  contractId: z.string().uuid().nullable().optional(),
  priority: z.nativeEnum(ContractPriority).default('MEDIUM'),
  estimatedValue: z.coerce.number().min(0).nullable().optional(),
  currency: z.string().length(3).default('USD'),
  targetDate: z.string().nullable().optional(),
  formValues: z.record(z.any()).default({}),
  idempotencyKey: z.string().max(150).optional(),
  submitImmediately: z.boolean().default(false),
});

export const updateRequestSchema = z.object({
  title: z.string().min(2).max(300).optional(),
  description: z.string().max(5000).nullable().optional(),
  counterpartyId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  assignedOwnerId: z.string().uuid().nullable().optional(),
  priority: z.nativeEnum(ContractPriority).optional(),
  estimatedValue: z.coerce.number().min(0).nullable().optional(),
  currency: z.string().length(3).optional(),
  targetDate: z.string().nullable().optional(),
  formValues: z.record(z.any()).optional(),
});

export const submitRequestSchema = z.object({
  idempotencyKey: z.string().max(150).optional(),
  formValues: z.record(z.any()).optional(),
});

export const rejectRequestSchema = z.object({
  reason: z.string().min(2).max(1000),
});
