import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class DepartmentsService {
  async list(organizationId: string, includeInactive = false) {
    return prisma.department.findMany({
      where: {
        organizationId,
        deletedAt: null,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        _count: {
          select: {
            users: true,
            contracts: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async create(
    organizationId: string,
    actorId: string,
    input: { name: string; code: string; description?: string },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    return prisma.$transaction(async (tx) => {
      const dept = await tx.department.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.toUpperCase().trim(),
          description: input.description,
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'DEPARTMENT_CREATED',
          entityType: 'Department',
          entityId: dept.id,
          metadata: { name: dept.name, code: dept.code },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return dept;
    });
  }

  async update(
    organizationId: string,
    id: string,
    actorId: string,
    input: { name?: string; code?: string; description?: string | null; isActive?: boolean },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.department.findFirst({
      where: { id, organizationId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Department not found');

    return prisma.$transaction(async (tx) => {
      const dept = await tx.department.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.code !== undefined ? { code: input.code.toUpperCase().trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'DEPARTMENT_UPDATED',
          entityType: 'Department',
          entityId: dept.id,
          metadata: { updatedFields: Object.keys(input) },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return dept;
    });
  }

  async deactivate(
    organizationId: string,
    id: string,
    actorId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.department.findFirst({
      where: { id, organizationId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Department not found');

    await prisma.$transaction(async (tx) => {
      await tx.department.update({
        where: { id },
        data: { isActive: false, deletedAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'DEPARTMENT_DEACTIVATED',
          entityType: 'Department',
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

export const departmentsService = new DepartmentsService();
