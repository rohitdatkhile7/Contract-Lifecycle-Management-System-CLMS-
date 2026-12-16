import { prisma } from '../../config/database';

export class DashboardService {
  async getOverview(organizationId: string) {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    const baseWhere = { organizationId, deletedAt: null };

    const [
      statusGroups,
      activeValueAgg,
      totalValueAgg,
      expiring30Count,
      expiring60Count,
      expiring90Count,
      deptGroups,
      typeGroups,
      departments,
      contractTypes,
      upcomingExpirations,
      recentContracts,
      recentActivities,
      organization,
    ] = await Promise.all([
      prisma.contract.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { _all: true },
        _sum: { contractValue: true },
      }),
      prisma.contract.aggregate({
        where: { ...baseWhere, status: 'ACTIVE' },
        _sum: { contractValue: true },
      }),
      prisma.contract.aggregate({
        where: { ...baseWhere, status: { not: 'ARCHIVED' } },
        _sum: { contractValue: true },
      }),
      prisma.contract.count({
        where: {
          ...baseWhere,
          status: { in: ['ACTIVE', 'APPROVED'] },
          expirationDate: { gte: now, lte: in30Days },
        },
      }),
      prisma.contract.count({
        where: {
          ...baseWhere,
          status: { in: ['ACTIVE', 'APPROVED'] },
          expirationDate: { gte: now, lte: in60Days },
        },
      }),
      prisma.contract.count({
        where: {
          ...baseWhere,
          status: { in: ['ACTIVE', 'APPROVED'] },
          expirationDate: { gte: now, lte: in90Days },
        },
      }),
      prisma.contract.groupBy({
        by: ['departmentId'],
        where: { ...baseWhere, status: { not: 'ARCHIVED' } },
        _count: { _all: true },
        _sum: { contractValue: true },
      }),
      prisma.contract.groupBy({
        by: ['contractTypeId'],
        where: { ...baseWhere, status: { not: 'ARCHIVED' } },
        _count: { _all: true },
        _sum: { contractValue: true },
      }),
      prisma.department.findMany({
        where: { organizationId, deletedAt: null },
        select: { id: true, name: true, code: true },
      }),
      prisma.contractType.findMany({
        where: { organizationId },
        select: { id: true, name: true, code: true },
      }),
      prisma.contract.findMany({
        where: {
          ...baseWhere,
          status: { in: ['ACTIVE', 'APPROVED'] },
          expirationDate: { gte: now, lte: in90Days },
        },
        include: {
          counterparty: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
          owner: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { expirationDate: 'asc' },
        take: 8,
      }),
      prisma.contract.findMany({
        where: { ...baseWhere, status: { not: 'ARCHIVED' } },
        include: {
          counterparty: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
          contractType: { select: { id: true, name: true, code: true } },
          owner: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.auditLog.findMany({
        where: { organizationId },
        include: {
          actor: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.organization.findUnique({
        where: { id: organizationId },
        select: { defaultCurrency: true },
      }),
    ]);

    const statusCountMap = new Map<string, number>();
    let totalContracts = 0;
    for (const g of statusGroups) {
      statusCountMap.set(g.status, g._count._all);
      totalContracts += g._count._all;
    }

    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const typeMap = new Map(contractTypes.map((t) => [t.id, t]));

    return {
      currency: organization?.defaultCurrency || 'USD',
      kpis: {
        totalContracts,
        activeContracts: statusCountMap.get('ACTIVE') || 0,
        draftContracts: statusCountMap.get('DRAFT') || 0,
        underReviewContracts:
          (statusCountMap.get('PENDING_REVIEW') || 0) +
          (statusCountMap.get('UNDER_REVIEW') || 0),
        approvedContracts: statusCountMap.get('APPROVED') || 0,
        expiredContracts: statusCountMap.get('EXPIRED') || 0,
        terminatedContracts: statusCountMap.get('TERMINATED') || 0,
        archivedContracts: statusCountMap.get('ARCHIVED') || 0,
        upcomingExpirations30: expiring30Count,
        upcomingExpirations60: expiring60Count,
        upcomingExpirations90: expiring90Count,
        activeContractValue: Number(activeValueAgg._sum.contractValue || 0),
        totalContractValue: Number(totalValueAgg._sum.contractValue || 0),
      },
      statusDistribution: statusGroups.map((g) => ({
        status: g.status,
        count: g._count._all,
        totalValue: Number(g._sum.contractValue || 0),
      })),
      byDepartment: deptGroups
        .map((g) => ({
          departmentId: g.departmentId,
          name: deptMap.get(g.departmentId)?.name || 'Unknown',
          code: deptMap.get(g.departmentId)?.code || '',
          count: g._count._all,
          totalValue: Number(g._sum.contractValue || 0),
        }))
        .sort((a, b) => b.count - a.count),
      byCategory: typeGroups
        .map((g) => ({
          contractTypeId: g.contractTypeId,
          name: typeMap.get(g.contractTypeId)?.name || 'Unknown',
          code: typeMap.get(g.contractTypeId)?.code || '',
          count: g._count._all,
          totalValue: Number(g._sum.contractValue || 0),
        }))
        .sort((a, b) => b.count - a.count),
      upcomingExpirations,
      recentContracts,
      recentActivities,
    };
  }
}

export const dashboardService = new DashboardService();
