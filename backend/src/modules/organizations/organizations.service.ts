import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class OrganizationsService {
  async getCurrent(organizationId: string) {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        settings: true,
        _count: {
          select: {
            users: true,
            departments: true,
            contracts: true,
            counterparties: true,
          },
        },
      },
    });
    if (!org) throw AppError.notFound('Organization not found');
    return org;
  }

  async updateCurrent(
    organizationId: string,
    actorId: string,
    input: {
      name?: string;
      legalName?: string | null;
      logoUrl?: string | null;
      industry?: string | null;
      website?: string | null;
      taxId?: string | null;
      address?: string | null;
      phone?: string | null;
      email?: string | null;
      timezone?: string;
      defaultCurrency?: string;
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const updated = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: organizationId },
        data: {
          ...input,
          logoUrl: input.logoUrl === '' ? null : input.logoUrl,
          website: input.website === '' ? null : input.website,
          email: input.email === '' ? null : input.email,
          ...(input.defaultCurrency ? { defaultCurrency: input.defaultCurrency.toUpperCase() } : {}),
        },
        include: { settings: true },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'ORGANIZATION_UPDATED',
          entityType: 'Organization',
          entityId: organizationId,
          metadata: { updatedFields: Object.keys(input) },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return org;
    });

    return updated;
  }

  async updateSettings(
    organizationId: string,
    actorId: string,
    input: {
      contractNumberPrefix?: string;
      reminderIntervals?: number[];
      maxFileSizeMb?: number;
      allowedMimeTypes?: string[];
      requireTwoFactor?: boolean;
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    return prisma.$transaction(async (tx) => {
      const settings = await tx.organizationSettings.upsert({
        where: { organizationId },
        create: {
          organizationId,
          contractNumberPrefix: input.contractNumberPrefix ?? 'CNT',
          reminderIntervals: (input.reminderIntervals ?? [90, 60, 30, 7]) as Prisma.InputJsonValue,
          maxFileSizeMb: input.maxFileSizeMb ?? 25,
          allowedMimeTypes: (input.allowedMimeTypes ?? [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
          ]) as Prisma.InputJsonValue,
          requireTwoFactor: input.requireTwoFactor ?? false,
        },
        update: {
          ...(input.contractNumberPrefix ? { contractNumberPrefix: input.contractNumberPrefix } : {}),
          ...(input.reminderIntervals
            ? { reminderIntervals: input.reminderIntervals as Prisma.InputJsonValue }
            : {}),
          ...(input.maxFileSizeMb !== undefined ? { maxFileSizeMb: input.maxFileSizeMb } : {}),
          ...(input.allowedMimeTypes
            ? { allowedMimeTypes: input.allowedMimeTypes as Prisma.InputJsonValue }
            : {}),
          ...(input.requireTwoFactor !== undefined
            ? { requireTwoFactor: input.requireTwoFactor }
            : {}),
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'ORGANIZATION_SETTINGS_UPDATED',
          entityType: 'OrganizationSettings',
          entityId: settings.id,
          metadata: { updatedFields: Object.keys(input) },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return settings;
    });
  }
}

export const organizationsService = new OrganizationsService();
