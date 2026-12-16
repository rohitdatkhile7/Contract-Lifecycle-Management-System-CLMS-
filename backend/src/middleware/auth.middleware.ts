import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from '../utils/app-error';

export interface AuthContext {
  userId: string;
  organizationId: string;
  sessionId: string;
  email: string;
  roles: string[];
  permissions: Set<string>;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      validatedQuery?: unknown;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw AppError.unauthorized('Empty bearer token');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw AppError.unauthorized('Invalid or expired access token', 'TOKEN_EXPIRED');
    }

    const session = await prisma.userSession.findUnique({
      where: { id: payload.sessionId },
      select: { id: true, revokedAt: true, expiresAt: true },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw AppError.unauthorized('Session has expired or been revoked', 'SESSION_REVOKED');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        organization: { select: { id: true, isActive: true } },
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

    if (!user || !user.isActive) {
      throw AppError.forbidden('User account is inactive or unavailable', 'USER_INACTIVE');
    }

    if (!user.organization.isActive) {
      throw AppError.forbidden('Organization is inactive', 'ORGANIZATION_INACTIVE');
    }

    // Tenant isolation guard: verify optional X-Organization-Id header matches token org
    const headerOrgId = req.headers['x-organization-id'];
    if (typeof headerOrgId === 'string' && headerOrgId && headerOrgId !== user.organizationId) {
      throw AppError.forbidden('Cross-organization access denied', 'TENANT_MISMATCH');
    }

    const roles: string[] = [];
    const permissions = new Set<string>();

    for (const ur of user.userRoles) {
      roles.push(ur.role.name);
      for (const rp of ur.role.rolePermissions) {
        permissions.add(rp.permission.code);
      }
    }

    req.auth = {
      userId: user.id,
      organizationId: user.organizationId,
      sessionId: payload.sessionId,
      email: user.email,
      roles,
      permissions,
    };

    next();
  } catch (err) {
    next(err);
  }
}
