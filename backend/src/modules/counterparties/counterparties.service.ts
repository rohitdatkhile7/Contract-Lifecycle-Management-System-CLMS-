import { CounterpartyStatus, CounterpartyType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class CounterpartiesService {
  async list(
    organizationId: string,
    query: {
      page?: number;
      limit?: number;
      q?: string;
      type?: CounterpartyType;
      status?: CounterpartyStatus;
    }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);

    const where: Prisma.CounterpartyWhereInput = {
      organizationId,
      deletedAt: null,
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { contactPerson: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
              { taxId: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.counterparty.findMany({
        where,
        include: {
          _count: {
            select: { contracts: { where: { deletedAt: null } } },
          },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.counterparty.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getById(organizationId: string, id: string) {
    const counterparty = await prisma.counterparty.findFirst({
      where: { id, organizationId, deletedAt: null },
      include: {
        contracts: {
          where: { deletedAt: null },
          include: {
            contractType: { select: { id: true, name: true, code: true } },
            department: { select: { id: true, name: true, code: true } },
            owner: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!counterparty) throw AppError.notFound('Counterparty not found');

    const history = await prisma.auditLog.findMany({
      where: {
        organizationId,
        entityType: 'Counterparty',
        entityId: id,
      },
      include: {
        actor: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return {
      ...counterparty,
      relationshipHistory: history,
    };
  }

  async create(
    organizationId: string,
    actorId: string,
    input: {
      name: string;
      type: CounterpartyType;
      status: CounterpartyStatus;
      contactPerson?: string;
      email?: string;
      phone?: string;
      address?: string;
      taxId?: string;
      registrationNumber?: string;
      website?: string;
      notes?: string;
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    return prisma.$transaction(async (tx) => {
      const cp = await tx.counterparty.create({
        data: {
          organizationId,
          name: input.name.trim(),
          type: input.type,
          status: input.status,
          contactPerson: input.contactPerson,
          email: input.email || null,
          phone: input.phone,
          address: input.address,
          taxId: input.taxId,
          registrationNumber: input.registrationNumber,
          website: input.website || null,
          notes: input.notes,
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'COUNTERPARTY_CREATED',
          entityType: 'Counterparty',
          entityId: cp.id,
          metadata: { name: cp.name, type: cp.type },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return cp;
    });
  }

  async update(
    organizationId: string,
    id: string,
    actorId: string,
    input: Partial<{
      name: string;
      type: CounterpartyType;
      status: CounterpartyStatus;
      contactPerson: string;
      email: string;
      phone: string;
      address: string;
      taxId: string;
      registrationNumber: string;
      website: string;
      notes: string;
    }>,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.counterparty.findFirst({
      where: { id, organizationId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Counterparty not found');

    return prisma.$transaction(async (tx) => {
      const updated = await tx.counterparty.update({
        where: { id },
        data: {
          ...input,
          ...(input.name ? { name: input.name.trim() } : {}),
          ...(input.email !== undefined ? { email: input.email || null } : {}),
          ...(input.website !== undefined ? { website: input.website || null } : {}),
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'COUNTERPARTY_UPDATED',
          entityType: 'Counterparty',
          entityId: id,
          metadata: { updatedFields: Object.keys(input) },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return updated;
    });
  }

  async remove(
    organizationId: string,
    id: string,
    actorId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.counterparty.findFirst({
      where: { id, organizationId, deletedAt: null },
      include: {
        _count: {
          select: { contracts: { where: { deletedAt: null, status: { not: 'ARCHIVED' } } } },
        },
      },
    });
    if (!existing) throw AppError.notFound('Counterparty not found');

    if (existing._count.contracts > 0) {
      throw AppError.badRequest(
        'Cannot remove counterparty with active contracts. Archive associated contracts first or mark status INACTIVE.',
        'COUNTERPARTY_IN_USE'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.counterparty.update({
        where: { id },
        data: { deletedAt: new Date(), status: 'INACTIVE' },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'COUNTERPARTY_DELETED',
          entityType: 'Counterparty',
          entityId: id,
          metadata: { name: existing.name },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );
    });
  }
}

export const counterpartiesService = new CounterpartiesService();
