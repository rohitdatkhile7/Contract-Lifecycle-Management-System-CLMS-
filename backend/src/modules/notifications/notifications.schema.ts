import { z } from 'zod';

export const listNotificationsSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  unreadOnly: z.enum(['true', 'false']).optional(),
});

export const updatePreferencesSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  onContractCreated: z.boolean().optional(),
  onStatusChanged: z.boolean().optional(),
  onContractAssigned: z.boolean().optional(),
  onExpirationReminder: z.boolean().optional(),
});
