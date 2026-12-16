import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';

export class NotificationsService {
  async notifyUser(input: {
    organizationId: string;
    userId: string;
    contractId?: string;
    type: NotificationType;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
    dedupeKey?: string;
  }): Promise<boolean> {
    const prefs = await prisma.notificationPreference.findUnique({
      where: { userId: input.userId },
    });

    if (prefs) {
      if (!prefs.inAppEnabled) return false;
      if (input.type === 'CONTRACT_CREATED' && !prefs.onContractCreated) return false;
      if (input.type === 'CONTRACT_STATUS_CHANGED' && !prefs.onStatusChanged) return false;
      if (input.type === 'CONTRACT_ASSIGNED' && !prefs.onContractAssigned) return false;
      if (input.type === 'CONTRACT_EXPIRING' && !prefs.onExpirationReminder) return false;
    }

    if (input.dedupeKey) {
      const existing = await prisma.notification.findUnique({
        where: { dedupeKey: input.dedupeKey },
        select: { id: true },
      });
      if (existing) return false;
    }

    try {
      await prisma.notification.create({
        data: {
          organizationId: input.organizationId,
          userId: input.userId,
          contractId: input.contractId ?? null,
          type: input.type,
          title: input.title,
          message: input.message,
          metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
          dedupeKey: input.dedupeKey,
        },
      });
      return true;
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        return false;
      }
      throw err;
    }
  }

  async listForUser(
    organizationId: string,
    userId: string,
    query: { page?: number; limit?: number; unreadOnly?: boolean }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);

    const where: Prisma.NotificationWhereInput = {
      organizationId,
      userId,
      ...(query.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        include: {
          contract: {
            select: { id: true, title: true, contractNumber: true, expirationDate: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({
        where: { organizationId, userId, isRead: false },
      }),
    ]);

    return {
      items,
      unreadCount,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async markAsRead(organizationId: string, userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, organizationId, userId },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    return prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: existing.readAt ?? new Date() },
    });
  }

  async markAllAsRead(organizationId: string, userId: string) {
    const res = await prisma.notification.updateMany({
      where: { organizationId, userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updatedCount: res.count };
  }

  async getPreferences(userId: string) {
    return prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updatePreferences(
    userId: string,
    input: {
      inAppEnabled?: boolean;
      emailEnabled?: boolean;
      onContractCreated?: boolean;
      onStatusChanged?: boolean;
      onContractAssigned?: boolean;
      onExpirationReminder?: boolean;
    }
  ) {
    return prisma.notificationPreference.upsert({
      where: { userId },
      update: input,
      create: { userId, ...input },
    });
  }

  /**
   * Checks upcoming contract expirations across organizations (or a single org)
   * against configured reminder intervals (e.g., [90, 60, 30, 7] days).
   */
  async runExpirationReminderSweep(targetOrganizationId?: string): Promise<{
    organizationsChecked: number;
    notificationsCreated: number;
  }> {
    const settingsList = await prisma.organizationSettings.findMany({
      where: targetOrganizationId ? { organizationId: targetOrganizationId } : undefined,
      include: { organization: { select: { id: true, isActive: true } } },
    });

    const now = new Date();
    let notificationsCreated = 0;

    for (const settings of settingsList) {
      if (!settings.organization.isActive) continue;

      const rawIntervals = Array.isArray(settings.reminderIntervals)
        ? settings.reminderIntervals
        : [90, 60, 30, 7];
      const intervals = rawIntervals
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0)
        .sort((a, b) => a - b);

      if (intervals.length === 0) continue;

      const maxInterval = Math.max(...intervals);
      const upperBound = new Date(now.getTime() + maxInterval * 24 * 60 * 60 * 1000);

      const contracts = await prisma.contract.findMany({
        where: {
          organizationId: settings.organizationId,
          deletedAt: null,
          status: { in: ['ACTIVE', 'APPROVED'] },
          expirationDate: {
            gte: now,
            lte: upperBound,
          },
        },
        select: {
          id: true,
          title: true,
          contractNumber: true,
          expirationDate: true,
          ownerId: true,
        },
      });

      for (const contract of contracts) {
        if (!contract.expirationDate) continue;
        const msRemaining = contract.expirationDate.getTime() - now.getTime();
        const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));

        // Match smallest configured interval >= daysRemaining
        const matchedInterval = intervals.find((interval) => daysRemaining <= interval);
        if (!matchedInterval) continue;

        const expDateKey = contract.expirationDate.toISOString().slice(0, 10);
        const dedupeKey = `exp:${contract.id}:${matchedInterval}:${expDateKey}`;

        const created = await this.notifyUser({
          organizationId: settings.organizationId,
          userId: contract.ownerId,
          contractId: contract.id,
          type: 'CONTRACT_EXPIRING',
          title: `Contract Expiring in ${daysRemaining} Day${daysRemaining === 1 ? '' : 's'}`,
          message: `"${contract.title}" (${contract.contractNumber}) expires on ${expDateKey} (${matchedInterval}-day reminder).`,
          metadata: {
            contractNumber: contract.contractNumber,
            daysRemaining,
            reminderIntervalDays: matchedInterval,
            expirationDate: expDateKey,
          },
          dedupeKey,
        });

        if (created) notificationsCreated += 1;
      }
    }

    logger.debug('Expiration reminder sweep completed', {
      organizationsChecked: settingsList.length,
      notificationsCreated,
    });

    return {
      organizationsChecked: settingsList.length,
      notificationsCreated,
    };
  }
}

export const notificationsService = new NotificationsService();
