import { z } from 'zod';
import { WorkflowAssignmentType, WorkflowStepType } from '@prisma/client';

export const workflowStepInputSchema = z.object({
  stepKey: z.string().min(1).max(80),
  name: z.string().min(1).max(150),
  stepType: z.nativeEnum(WorkflowStepType),
  instructions: z.string().max(2000).nullable().optional(),
  assignmentType: z.nativeEnum(WorkflowAssignmentType).default('CONTRACT_OWNER'),
  assignmentConfig: z.record(z.any()).default({}),
  dueDays: z.number().int().min(1).max(365).nullable().optional(),
  config: z.record(z.any()).default({}),
  positionX: z.number().default(0),
  positionY: z.number().default(0),
  displayOrder: z.number().int().default(0),
});

export const workflowTransitionInputSchema = z.object({
  sourceStepKey: z.string().min(1),
  targetStepKey: z.string().min(1),
  label: z.string().max(120).nullable().optional(),
  priority: z.number().int().default(0),
  conditionRule: z.record(z.any()).nullable().optional(),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(2).max(200),
  code: z.string().min(2).max(80).regex(/^[A-Z0-9_-]+$/),
  description: z.string().max(1000).optional(),
  steps: z.array(workflowStepInputSchema).optional(),
  transitions: z.array(workflowTransitionInputSchema).optional(),
});

export const updateWorkflowVersionSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  description: z.string().max(1000).nullable().optional(),
  viewport: z.record(z.any()).default({}),
  steps: z.array(workflowStepInputSchema),
  transitions: z.array(workflowTransitionInputSchema),
});

export const startWorkflowSchema = z.object({
  workflowId: z.string().uuid(),
  contractId: z.string().uuid().optional(),
  requestId: z.string().uuid().optional(),
  contextData: z.record(z.any()).default({}),
});
