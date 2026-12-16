import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';
import { hashPassword, verifyPassword } from '../../utils/crypto';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { auditLogService } from '../audit-logs/audit-logs.service';

function sanitizeUser(user: any) {
  return {
    id: user.id,
    organizationId: user.organizationId,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    jobTitle: user.jobTitle,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    department: user.department
      ? { id: user.department.id, name: user.department.name, code: user.department.code }
      : null,
    roles: (user.userRoles || []).map((ur: any) => ({
      id: ur.role.id,
      name: ur.role.name,
    })),
  };
}

export class UsersService {
  async list(
    organizationId: string,
    query: {
      page?: number;
      limit?: number;
      q?: string;
      departmentId?: string;
      roleId?: string;
      isActive?: string;
    }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);

    const where: Prisma.UserWhereInput = {
      organizationId,
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive === 'true' } : {}),
      ...(query.roleId ? { userRoles: { some: { roleId: query.roleId } } } : {}),
      ...(query.q
        ? {
            OR: [
              { firstName: { contains: query.q, mode: 'insensitive' } },
              { lastName: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
              { jobTitle: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          department: true,
          userRoles: { include: { role: true } },
        },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items: users.map(sanitizeUser),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getById(organizationId: string, userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, organizationId },
      include: {
        department: true,
        userRoles: { include: { role: true } },
      },
    });
    if (!user) throw AppError.notFound('User not found');
    return sanitizeUser(user);
  }

  async create(
    organizationId: string,
    actorId: string,
    input: {
      email: string;
      firstName: string;
      lastName: string;
      password: string;
      jobTitle?: string;
      phone?: string;
      departmentId?: string | null;
      roleIds: string[];
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const roles = await prisma.role.findMany({
      where: { id: { in: input.roleIds }, organizationId },
    });
    if (roles.length !== input.roleIds.length) {
      throw AppError.badRequest('One or more roles do not belong to this organization');
    }

    if (input.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: input.departmentId, organizationId, deletedAt: null },
      });
      if (!dept) throw AppError.badRequest('Department not found in organization');
    }

    const passwordHash = await hashPassword(input.password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          organizationId,
          email: input.email.toLowerCase().trim(),
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          passwordHash,
          jobTitle: input.jobTitle,
          phone: input.phone,
          departmentId: input.departmentId ?? null,
        },
      });

      await tx.userRole.createMany({
        data: input.roleIds.map((roleId) => ({ userId: user.id, roleId })),
      });

      await tx.notificationPreference.create({
        data: { userId: user.id },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: 'USER_CREATED',
          entityType: 'User',
          entityId: user.id,
          metadata: { email: user.email, roles: roles.map((r) => r.name) },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { department: true, userRoles: { include: { role: true } } },
      });
    });

    return sanitizeUser(created);
  }

  async update(
    organizationId: string,
    userId: string,
    actorId: string,
    input: {
      firstName?: string;
      lastName?: string;
      jobTitle?: string | null;
      phone?: string | null;
      departmentId?: string | null;
      roleIds?: string[];
    },
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.user.findFirst({
      where: { id: userId, organizationId },
    });
    if (!existing) throw AppError.notFound('User not found');

    if (input.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: input.departmentId, organizationId, deletedAt: null },
      });
      if (!dept) throw AppError.badRequest('Department not found in organization');
    }

    let roleNames: string[] | undefined;
    if (input.roleIds) {
      const roles = await prisma.role.findMany({
        where: { id: { in: input.roleIds }, organizationId },
      });
      if (roles.length !== input.roleIds.length) {
        throw AppError.badRequest('One or more roles do not belong to this organization');
      }
      roleNames = roles.map((r) => r.name);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
          ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
          ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
        },
      });

      if (input.roleIds) {
        await tx.userRole.deleteMany({ where: { userId } });
        await tx.userRole.createMany({
          data: input.roleIds.map((roleId) => ({ userId, roleId })),
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: input.roleIds ? 'USER_PERMISSIONS_UPDATED' : 'USER_UPDATED',
          entityType: 'User',
          entityId: userId,
          metadata: {
            updatedFields: Object.keys(input),
            ...(roleNames ? { assignedRoles: roleNames } : {}),
          },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { department: true, userRoles: { include: { role: true } } },
      });
    });

    return sanitizeUser(updated);
  }

  async updateStatus(
    organizationId: string,
    userId: string,
    actorId: string,
    isActive: boolean,
    meta?: { ipAddress?: string; userAgent?: string }
  ) {
    if (userId === actorId && !isActive) {
      throw AppError.badRequest('You cannot deactivate your own account');
    }

    const existing = await prisma.user.findFirst({
      where: { id: userId, organizationId },
    });
    if (!existing) throw AppError.notFound('User not found');

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: { isActive },
        include: { department: true, userRoles: { include: { role: true } } },
      });

      if (!isActive) {
        await tx.userSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await auditLogService.record(
        {
          organizationId,
          actorId,
          action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          entityType: 'User',
          entityId: userId,
          metadata: { email: user.email },
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
        },
        tx
      );

      return user;
    });

    return sanitizeUser(updated);
  }

  async getActivity(organizationId: string, userId: string, page?: number, limit?: number) {
    const user = await prisma.user.findFirst({ where: { id: userId, organizationId } });
    if (!user) throw AppError.notFound('User not found');

    return auditLogService.list(organizationId, {
      actorId: userId,
      page,
      limit,
    });
  }

  async updateOwnProfile(
    organizationId: string,
    userId: string,
    input: {
      firstName?: string;
      lastName?: string;
      jobTitle?: string | null;
      phone?: string | null;
    }
  ) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
        ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
      },
      include: { department: true, userRoles: { include: { role: true } } },
    });

    await auditLogService.record({
      organizationId,
      actorId: userId,
      action: 'USER_PROFILE_UPDATED',
      entityType: 'User',
      entityId: userId,
      metadata: { updatedFields: Object.keys(input) },
    });

    return sanitizeUser(updated);
  }

  async changeOwnPassword(
    organizationId: string,
    userId: string,
    input: { currentPassword: string; newPassword: string }
  ) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const ok = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!ok) {
      throw AppError.badRequest('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
    }

    const newHash = await hashPassword(input.newPassword);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      });

      await auditLogService.record(
        {
          organizationId,
          actorId: userId,
          action: 'USER_PASSWORD_CHANGED',
          entityType: 'User',
          entityId: userId,
        },
        tx
      );
    });
  }
}

export const usersService = new UsersService();
