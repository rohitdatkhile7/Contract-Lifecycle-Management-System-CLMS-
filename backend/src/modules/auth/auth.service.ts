import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import {
  DEFAULT_CONTRACT_TYPES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_ROLES,
  PERMISSION_CATALOG,
} from '../../constants/permissions';
import { AppError } from '../../utils/app-error';
import { generateSecureToken, hashPassword, sha256, verifyPassword } from '../../utils/crypto';
import {
  parseExpiryToDate,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { auditLogService } from '../audit-logs/audit-logs.service';

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'org'}-${Math.random().toString(36).slice(2, 6)}`;
}

export class AuthService {
  async ensurePermissionsCatalog() {
    for (const perm of PERMISSION_CATALOG) {
      await prisma.permission.upsert({
        where: { code: perm.code },
        update: { module: perm.module, description: perm.description },
        create: perm,
      });
    }
    return prisma.permission.findMany();
  }

  private async buildAuthResponse(userId: string, sessionId: string, refreshToken: string) {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        organization: {
          include: { settings: true },
        },
        department: true,
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    const roles = user.userRoles.map((ur) => ({
      id: ur.role.id,
      name: ur.role.name,
    }));

    const permissionsSet = new Set<string>();
    for (const ur of user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permissionsSet.add(rp.permission.code);
      }
    }

    const accessToken = signAccessToken({
      sub: user.id,
      orgId: user.organizationId,
      sessionId,
      email: user.email,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        jobTitle: user.jobTitle,
        phone: user.phone,
        isActive: user.isActive,
        department: user.department
          ? { id: user.department.id, name: user.department.name, code: user.department.code }
          : null,
        roles,
        permissions: Array.from(permissionsSet).sort(),
      },
      organization: {
        id: user.organization.id,
        name: user.organization.name,
        legalName: user.organization.legalName,
        slug: user.organization.slug,
        logoUrl: user.organization.logoUrl,
        defaultCurrency: user.organization.defaultCurrency,
        timezone: user.organization.timezone,
        settings: user.organization.settings,
      },
    };
  }

  async registerOrganization(
    input: {
      organizationName: string;
      industry?: string;
      defaultCurrency: string;
      firstName: string;
      lastName: string;
      email: string;
      password: string;
    },
    meta: RequestMeta
  ) {
    const normalizedEmail = input.email.toLowerCase().trim();
    const allPermissions = await this.ensurePermissionsCatalog();
    const permissionByCode = new Map(allPermissions.map((p) => [p.code, p.id]));
    const passwordHash = await hashPassword(input.password);
    const slug = slugify(input.organizationName);

    const sessionId = uuidv4();
    const { createdUser, refreshToken } = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: input.organizationName.trim(),
          legalName: input.organizationName.trim(),
          slug,
          industry: input.industry,
          defaultCurrency: input.defaultCurrency.toUpperCase(),
        },
      });

      await tx.organizationSettings.create({
        data: {
          organizationId: org.id,
          contractNumberPrefix: 'CNT',
          reminderIntervals: [90, 60, 30, 7],
        },
      });

      const createdDepartments = await Promise.all(
        DEFAULT_DEPARTMENTS.map((dept) =>
          tx.department.create({
            data: { organizationId: org.id, ...dept },
          })
        )
      );

      await Promise.all(
        DEFAULT_CONTRACT_TYPES.map((ct) =>
          tx.contractType.create({
            data: { organizationId: org.id, ...ct, isSystem: true },
          })
        )
      );

      let orgAdminRoleId = '';
      for (const roleDef of DEFAULT_ROLES) {
        const role = await tx.role.create({
          data: {
            organizationId: org.id,
            name: roleDef.name,
            description: roleDef.description,
            isSystem: roleDef.isSystem,
          },
        });
        if (roleDef.name === 'Organization Admin') {
          orgAdminRoleId = role.id;
        }
        const permIds = roleDef.permissions
          .map((code) => permissionByCode.get(code))
          .filter((id): id is string => Boolean(id));

        if (permIds.length > 0) {
          await tx.rolePermission.createMany({
            data: permIds.map((permissionId) => ({ roleId: role.id, permissionId })),
          });
        }
      }

      const legalDept = createdDepartments.find((d) => d.code === 'LEGAL') || createdDepartments[0];

      const user = await tx.user.create({
        data: {
          organizationId: org.id,
          departmentId: legalDept.id,
          email: normalizedEmail,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          jobTitle: 'Organization Administrator',
          lastLoginAt: new Date(),
        },
      });

      await tx.userRole.create({
        data: { userId: user.id, roleId: orgAdminRoleId },
      });

      await tx.notificationPreference.create({
        data: { userId: user.id },
      });

      const refreshJwt = signRefreshToken({
        sub: user.id,
        orgId: org.id,
        sessionId,
      });

      await tx.userSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          refreshTokenHash: sha256(refreshJwt),
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          expiresAt: parseExpiryToDate(env.JWT_REFRESH_EXPIRES_IN),
        },
      });

      await auditLogService.record(
        {
          organizationId: org.id,
          actorId: user.id,
          action: 'ORGANIZATION_REGISTERED',
          entityType: 'Organization',
          entityId: org.id,
          metadata: { organizationName: org.name, adminEmail: user.email },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return { createdUser: user, refreshToken: refreshJwt };
    });

    return this.buildAuthResponse(createdUser.id, sessionId, refreshToken);
  }

  async login(
    input: { email: string; password: string; organizationSlug?: string },
    meta: RequestMeta
  ) {
    const email = input.email.toLowerCase().trim();

    const users = await prisma.user.findMany({
      where: {
        email,
        ...(input.organizationSlug ? { organization: { slug: input.organizationSlug } } : {}),
      },
      include: { organization: true },
    });

    if (users.length === 0) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (users.length > 1 && !input.organizationSlug) {
      throw AppError.badRequest(
        'Multiple organizations found for this email; please specify organizationSlug',
        'ORGANIZATION_SLUG_REQUIRED'
      );
    }

    const user = users[0];

    if (!user.isActive || !user.organization.isActive) {
      throw AppError.forbidden('Account or organization is inactive', 'ACCOUNT_INACTIVE');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      await auditLogService.record({
        organizationId: user.organizationId,
        actorId: user.id,
        action: 'USER_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        metadata: { reason: 'Invalid password' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const sessionId = uuidv4();
    const refreshToken = signRefreshToken({
      sub: user.id,
      orgId: user.organizationId,
      sessionId,
    });

    await prisma.$transaction(async (tx) => {
      await tx.userSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          refreshTokenHash: sha256(refreshToken),
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          expiresAt: parseExpiryToDate(env.JWT_REFRESH_EXPIRES_IN),
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'USER_LOGIN',
          entityType: 'User',
          entityId: user.id,
          metadata: { sessionId },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );
    });

    return this.buildAuthResponse(user.id, sessionId, refreshToken);
  }

  async refresh(refreshToken: string, meta: RequestMeta) {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw AppError.unauthorized('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
    }

    const session = await prisma.userSession.findUnique({
      where: { id: payload.sessionId },
      include: { user: { include: { organization: true } } },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw AppError.unauthorized('Session expired or revoked', 'SESSION_REVOKED');
    }

    if (session.refreshTokenHash !== sha256(refreshToken)) {
      // Token reuse detected -> revoke session immediately
      await prisma.userSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw AppError.unauthorized('Refresh token reuse detected; session revoked', 'TOKEN_REUSE');
    }

    if (!session.user.isActive || !session.user.organization.isActive) {
      throw AppError.forbidden('Account or organization is inactive', 'ACCOUNT_INACTIVE');
    }

    const newRefreshToken = signRefreshToken({
      sub: session.userId,
      orgId: session.user.organizationId,
      sessionId: session.id,
    });

    await prisma.userSession.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: sha256(newRefreshToken),
        expiresAt: parseExpiryToDate(env.JWT_REFRESH_EXPIRES_IN),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    return this.buildAuthResponse(session.userId, session.id, newRefreshToken);
  }

  async logout(sessionId: string, userId: string, organizationId: string, meta: RequestMeta) {
    await prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await auditLogService.record({
      organizationId,
      actorId: userId,
      action: 'USER_LOGOUT',
      entityType: 'UserSession',
      entityId: sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async logoutAll(userId: string, organizationId: string, meta: RequestMeta) {
    await prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await auditLogService.record({
      organizationId,
      actorId: userId,
      action: 'USER_LOGOUT_ALL',
      entityType: 'User',
      entityId: userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async forgotPassword(input: { email: string; organizationSlug?: string }, meta: RequestMeta) {
    const email = input.email.toLowerCase().trim();
    const user = await prisma.user.findFirst({
      where: {
        email,
        isActive: true,
        ...(input.organizationSlug ? { organization: { slug: input.organizationSlug } } : {}),
      },
    });

    if (!user) {
      // Do not leak email existence
      return {
        message: 'If an account with that email exists, password reset instructions have been issued.',
      };
    }

    const rawToken = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawToken),
        expiresAt,
      },
    });

    await auditLogService.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    logger.info('Password reset token generated (email transport stub)', {
      email: user.email,
      expiresAt: expiresAt.toISOString(),
    });

    return {
      message: 'If an account with that email exists, password reset instructions have been issued.',
      ...(env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    };
  }

  async resetPassword(input: { token: string; newPassword: string }, meta: RequestMeta) {
    const tokenHash = sha256(input.token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw AppError.badRequest('Invalid or expired password reset token', 'INVALID_RESET_TOKEN');
    }

    const newHash = await hashPassword(input.newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: newHash },
      });

      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      // Revoke all existing sessions on password reset
      await tx.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await auditLogService.record(
        {
          organizationId: record.user.organizationId,
          actorId: record.userId,
          action: 'PASSWORD_RESET_COMPLETED',
          entityType: 'User',
          entityId: record.userId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );
    });
  }

  async getMe(userId: string) {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        organization: { include: { settings: true } },
        department: true,
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    const permissions = new Set<string>();
    const roles = user.userRoles.map((ur) => {
      for (const rp of ur.role.rolePermissions) {
        permissions.add(rp.permission.code);
      }
      return { id: ur.role.id, name: ur.role.name };
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        jobTitle: user.jobTitle,
        phone: user.phone,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        department: user.department
          ? { id: user.department.id, name: user.department.name, code: user.department.code }
          : null,
        roles,
        permissions: Array.from(permissions).sort(),
      },
      organization: {
        id: user.organization.id,
        name: user.organization.name,
        legalName: user.organization.legalName,
        slug: user.organization.slug,
        logoUrl: user.organization.logoUrl,
        defaultCurrency: user.organization.defaultCurrency,
        timezone: user.organization.timezone,
        settings: user.organization.settings,
      },
    };
  }
}

export const authService = new AuthService();
