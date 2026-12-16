import { z } from 'zod';
import {
  ConfidentialityLevel,
  ContractPriority,
  ContractStatus,
} from '@prisma/client';

const customFieldInputSchema = z.object({
  fieldId: z.string().uuid(),
  valueText: z.string().max(2000).nullable(),
});

export const listContractsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  q: z.string().optional(),
  departmentId: z.string().uuid().optional(),
  contractTypeId: z.string().uuid().optional(),
  status: z.nativeEnum(ContractStatus).optional(),
  ownerId: z.string().uuid().optional(),
  counterpartyId: z.string().uuid().optional(),
  priority: z.nativeEnum(ContractPriority).optional(),
  confidentiality: z.nativeEnum(ConfidentialityLevel).optional(),
  effectiveFrom: z.string().optional(),
  effectiveTo: z.string().optional(),
  expirationFrom: z.string().optional(),
  expirationTo: z.string().optional(),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'contractValue', 'expirationDate', 'title', 'contractNumber'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  includeArchived: z.enum(['true', 'false']).optional(),
});

export const createContractSchema = z.object({
  title: z.string().min(2).max(300),
  contractNumber: z.string().min(2).max(80).optional(),
  description: z.string().max(5000).optional(),
  contractTypeId: z.string().uuid(),
  departmentId: z.string().uuid(),
  counterpartyId: z.string().uuid(),
  ownerId: z.string().uuid().optional(),
  status: z.nativeEnum(ContractStatus).default('DRAFT'),
  priority: z.nativeEnum(ContractPriority).default('MEDIUM'),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default('CONFIDENTIAL'),
  contractValue: z.coerce.number().min(0).max(999999999999).nullable().optional(),
  currency: z.string().length(3).default('USD'),
  effectiveDate: z.string().nullable().optional(),
  expirationDate: z.string().nullable().optional(),
  signingDate: z.string().nullable().optional(),
  autoRenew: z.boolean().default(false),
  tags: z.array(z.string().max(50)).max(20).default([]),
  customFields: z.array(customFieldInputSchema).optional(),
});

export const updateContractSchema = z.object({
  title: z.string().min(2).max(300).optional(),
  description: z.string().max(5000).nullable().optional(),
  contractTypeId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  counterpartyId: z.string().uuid().optional(),
  ownerId: z.string().uuid().optional(),
  priority: z.nativeEnum(ContractPriority).optional(),
  confidentiality: z.nativeEnum(ConfidentialityLevel).optional(),
  contractValue: z.coerce.number().min(0).max(999999999999).nullable().optional(),
  currency: z.string().length(3).optional(),
  effectiveDate: z.string().nullable().optional(),
  expirationDate: z.string().nullable().optional(),
  signingDate: z.string().nullable().optional(),
  autoRenew: z.boolean().optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  customFields: z.array(customFieldInputSchema).optional(),
});

export const transitionStatusSchema = z.object({
  status: z.nativeEnum(ContractStatus),
  reason: z.string().max(500).optional(),
});
