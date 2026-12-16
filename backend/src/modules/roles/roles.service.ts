import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { auditLogService } from '../audit-logs/audit-logs.service';

export class RolesService {
  async listPermissions() {
    return prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });
  }

  async listRoles(organizationId: string) {
    const roles = await prisma.role.findMany({
      where: { organizationId },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
        _count: {
          select: { userRoles: true },
        },
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });

    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      userCount: r._count.userRoles,
      permissions: r.rolePermissions.map((rp) => rp.permission),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  async createRole(
    organizationId: string,
    actorId: string,
    input: { name: string; description?: string; permissionIds: string[] },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const perms = await prisma.permission.findMany({
      where: { id: { in: input.permissionIds } },
    });
    if (perms.length !== input.permissionIds.length) {
      throw AppError.badRequest('One or more invalid permission IDs provided');
    }

    return prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          organizationId,
          name: input.name.trim(),
          description: input.description,
          isSystem: false,
        },
      });

      await tx.rolePermission.createMany({
        data: input.permissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'ROLE_CREATED',
          entityType: 'Role',
          entityId: role.id,
          metadata: { name: role.name, permissionCount: input.permissionIds.length },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return tx.role.findUniqueOrThrow({
        where: { id: role.id },
        include: {
          rolePermissions: { include: { permission: true } },
        },
      });
    });
  }

  async updateRole(
    organizationId: string,
    roleId: string,
    actorId: string,
    input: { name?: string; description?: string | null; permissionIds?: string[] },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.role.findFirst({
      where: { id: roleId, organizationId },
    });
    if (!existing) throw AppError.notFound('Role not found');

    if (input.permissionIds) {
      const perms = await prisma.permission.findMany({
        where: { id: { in: input.permissionIds } },
      });
      if (perms.length !== input.permissionIds.length) {
        throw AppError.badRequest('One or more invalid permission IDs provided');
      }
    }

    return prisma.$transaction(async (tx) => {
      if (input.name !== undefined || input.description !== undefined) {
        await tx.role.update({
          where: { id: roleId },
          data: {
            ...(input.name !== undefined && !existing.isSystem ? { name: input.name.trim() } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
          },
        });
      }

      if (input.permissionIds) {
        await tx.rolePermission.deleteMany({ where: { roleId } });
        if (input.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: input.permissionIds.map((permissionId) => ({
              roleId,
              permissionId,
            })),
          });
        }
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'ROLE_UPDATED',
          entityType: 'Role',
          entityId: roleId,
          metadata: {
            roleName: existing.name,
            updatedPermissions: Boolean(input.permissionIds),
          },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      const updated = await tx.role.findUniqueOrThrow({
        where: { id: roleId },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
        },
      });

      return {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        isSystem: updated.isSystem,
        userCount: updated._count.userRoles,
        permissions: updated.rolePermissions.map((rp) => rp.permission),
      };
    });
  }

  async deleteRole(
    organizationId: string,
    roleId: string,
    actorId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.role.findFirst({
      where: { id: roleId, organizationId },
      include: { _count: { select: { userRoles: true } } },
    });
    if (!existing) throw AppError.notFound('Role not found');
    if (existing.isSystem) {
      throw AppError.badRequest('System roles cannot be deleted', 'SYSTEM_ROLE_PROTECTED');
    }
    if (existing._count.userRoles > 0) {
      throw AppError.badRequest(
        'Cannot delete role currently assigned to users',
        'ROLE_IN_USE'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.role.delete({ where: { id: roleId } });
      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'ROLE_DELETED',
          entityType: 'Role',
          entityId: roleId,
          metadata: { name: existing.name },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );
    });
  }
}

export const rolesService = new RolesService();
