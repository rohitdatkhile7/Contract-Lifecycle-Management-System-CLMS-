import { z } from 'zod';
import { ClauseRiskLevel, ClauseStatus } from '@prisma/client';

export const createClauseCategorySchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(60).regex(/^[A-Z0-9_-]+$/),
  description: z.string().max(1000).optional(),
});

export const createClauseSchema = z.object({
  categoryId: z.string().uuid(),
  parentClauseId: z.string().uuid().nullable().optional(),
  code: z.string().min(2).max(80).regex(/^[A-Z0-9_-]+$/),
  title: z.string().min(2).max(200),
  description: z.string().max(1000).optional(),
  clauseType: z.string().max(60).default('STANDARD'),
  jurisdiction: z.string().max(120).optional(),
  language: z.string().max(20).default('en'),
  riskLevel: z.nativeEnum(ClauseRiskLevel).default('LOW'),
  applicableContractTypes: z.array(z.string()).default([]),
  contentText: z.string().min(5),
  contentJson: z.record(z.any()).nullable().optional(),
});

export const updateClauseVersionSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  description: z.string().max(1000).nullable().optional(),
  categoryId: z.string().uuid().optional(),
  clauseType: z.string().max(60).optional(),
  jurisdiction: z.string().max(120).nullable().optional(),
  riskLevel: z.nativeEnum(ClauseRiskLevel).optional(),
  applicableContractTypes: z.array(z.string()).optional(),
  contentText: z.string().min(5),
  contentJson: z.record(z.any()).nullable().optional(),
  changeSummary: z.string().max(500).optional(),
});

export const listClausesSchema = z.object({
  q: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  status: z.nativeEnum(ClauseStatus).optional(),
  riskLevel: z.nativeEnum(ClauseRiskLevel).optional(),
  jurisdiction: z.string().optional(),
});
