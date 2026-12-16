import { z } from 'zod';
import { TaskStatus } from '@prisma/client';

export const listTasksSchema = z.object({
  scope: z.enum(['mine', 'team', 'all']).default('mine'),
  status: z.nativeEnum(TaskStatus).optional(),
  contractId: z.string().uuid().optional(),
});

export const completeTaskSchema = z.object({
  completionNote: z.string().max(1000).optional(),
  outputData: z.record(z.any()).default({}),
});

export const reassignTaskSchema = z.object({
  assignedUserId: z.string().uuid(),
});
