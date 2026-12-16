import 'dotenv/config';
import { Prisma } from '@prisma/client';
import { prisma } from '../src/config/database';
import {
  DEFAULT_CONTRACT_TYPES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_ROLES,
  PERMISSION_CATALOG,
} from '../src/constants/permissions';
import { hashPassword } from '../src/utils/crypto';
import { notificationsService } from '../src/modules/notifications/notifications.service';
import { seedPhase2ForOrganization } from './seed-phase2';

async function seed() {
  console.log('Seeding Enterprise CLMS database...');

  // 1. Upsert global permission catalog
  for (const perm of PERMISSION_CATALOG) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }
  const allPerms = await prisma.permission.findMany();
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  // 2. Check if demo org already exists
  const existingOrg = await prisma.organization.findUnique({
    where: { slug: 'acme-enterprise' },
  });
  if (existingOrg) {
    await notificationsService.runExpirationReminderSweep(existingOrg.id);
    await seedPhase2ForOrganization(existingOrg.id);
    console.log('Demo organization already seeded. Ensured reminder notifications and Phase 2 defaults.');
    return;
  }

  const demoPasswordHash = await hashPassword('Enterprise@123');

  const org = await prisma.organization.create({
    data: {
      name: 'Acme Enterprise Corp',
      legalName: 'Acme Enterprise Corporation Inc.',
      slug: 'acme-enterprise',
      industry: 'Enterprise Technology & Cloud Services',
      website: 'https://acme-enterprise.example.com',
      taxId: 'US-EIN-94-3829104',
      address: '500 Market Street, Suite 1400, San Francisco, CA 94105',
      phone: '+1 (415) 555-0190',
      email: 'legal@acme-clms.com',
      timezone: 'America/Los_Angeles',
      defaultCurrency: 'USD',
    },
  });

  await prisma.organizationSettings.create({
    data: {
      organizationId: org.id,
      contractNumberPrefix: 'ACME',
      nextContractSequence: 11,
      reminderIntervals: [90, 60, 30, 7],
      maxFileSizeMb: 25,
    },
  });

  // 3. Departments
  const deptMap = new Map<string, string>();
  for (const d of DEFAULT_DEPARTMENTS) {
    const dept = await prisma.department.create({
      data: { organizationId: org.id, ...d },
    });
    deptMap.set(d.code, dept.id);
  }

  // 4. Contract Types
  const typeMap = new Map<string, string>();
  for (const ct of DEFAULT_CONTRACT_TYPES) {
    const type = await prisma.contractType.create({
      data: { organizationId: org.id, ...ct, isSystem: true },
    });
    typeMap.set(ct.code, type.id);
  }

  // 5. Roles & RolePermissions
  const roleMap = new Map<string, string>();
  for (const roleDef of DEFAULT_ROLES) {
    const role = await prisma.role.create({
      data: {
        organizationId: org.id,
        name: roleDef.name,
        description: roleDef.description,
        isSystem: roleDef.isSystem,
      },
    });
    roleMap.set(roleDef.name, role.id);

    const permIds = roleDef.permissions
      .map((c) => permByCode.get(c))
      .filter((id): id is string => Boolean(id));

    if (permIds.length > 0) {
      await prisma.rolePermission.createMany({
        data: permIds.map((permissionId) => ({ roleId: role.id, permissionId })),
      });
    }
  }

  // 6. Demo Users
  const demoUsers = [
    {
      email: 'admin@acme-clms.com',
      firstName: 'Elena',
      lastName: 'Vance',
      jobTitle: 'VP of Legal Operations & Admin',
      deptCode: 'LEGAL',
      roleName: 'Organization Admin',
    },
    {
      email: 'legal.manager@acme-clms.com',
      firstName: 'Marcus',
      lastName: 'Thorne',
      jobTitle: 'Senior Legal Manager',
      deptCode: 'LEGAL',
      roleName: 'Legal Manager',
    },
    {
      email: 'contract.manager@acme-clms.com',
      firstName: 'Priya',
      lastName: 'Nair',
      jobTitle: 'Enterprise Contract Manager',
      deptCode: 'PROCUREMENT',
      roleName: 'Contract Manager',
    },
    {
      email: 'finance.manager@acme-clms.com',
      firstName: 'David',
      lastName: 'Chen',
      jobTitle: 'Director of Commercial Finance',
      deptCode: 'FINANCE',
      roleName: 'Finance Manager',
    },
    {
      email: 'viewer@acme-clms.com',
      firstName: 'Sophia',
      lastName: 'Martinez',
      jobTitle: 'Compliance Analyst',
      deptCode: 'COMPLIANCE',
      roleName: 'Viewer',
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of demoUsers) {
    const user = await prisma.user.create({
      data: {
        organizationId: org.id,
        departmentId: deptMap.get(u.deptCode)!,
        email: u.email,
        passwordHash: demoPasswordHash,
        firstName: u.firstName,
        lastName: u.lastName,
        jobTitle: u.jobTitle,
      },
    });
    userMap.set(u.email, user.id);

    await prisma.userRole.create({
      data: { userId: user.id, roleId: roleMap.get(u.roleName)! },
    });
    await prisma.notificationPreference.create({
      data: { userId: user.id },
    });
  }

  const adminId = userMap.get('admin@acme-clms.com')!;
  const legalMgrId = userMap.get('legal.manager@acme-clms.com')!;
  const contractMgrId = userMap.get('contract.manager@acme-clms.com')!;
  const financeMgrId = userMap.get('finance.manager@acme-clms.com')!;

  // 7. Custom Metadata Fields
  const cfGoverningLaw = await prisma.contractCustomField.create({
    data: {
      organizationId: org.id,
      fieldKey: 'governing_law',
      label: 'Governing Law / Jurisdiction',
      fieldType: 'SELECT',
      options: ['Delaware, USA', 'California, USA', 'New York, USA', 'England & Wales', 'Singapore'],
      isRequired: false,
      displayOrder: 1,
    },
  });

  const cfNoticeDays = await prisma.contractCustomField.create({
    data: {
      organizationId: org.id,
      fieldKey: 'notice_period_days',
      label: 'Termination Notice Period (Days)',
      fieldType: 'NUMBER',
      isRequired: false,
      displayOrder: 2,
    },
  });

  const cfDpaIncluded = await prisma.contractCustomField.create({
    data: {
      organizationId: org.id,
      fieldKey: 'dpa_executed',
      label: 'Data Processing Addendum Executed',
      fieldType: 'BOOLEAN',
      isRequired: false,
      displayOrder: 3,
    },
  });

  // 8. Counterparties
  const counterpartiesData = [
    {
      name: 'CloudScale Infrastructure Inc.',
      type: 'VENDOR' as const,
      contactPerson: 'Rachel Kim',
      email: 'contracts@cloudscale.io',
      phone: '+1 (206) 555-0142',
      address: '400 Terry Ave N, Seattle, WA 98109',
      taxId: 'US-91-4421902',
      website: 'https://cloudscale.io',
    },
    {
      name: 'Global FinTech Holdings Ltd.',
      type: 'CLIENT' as const,
      contactPerson: 'Oliver Sterling',
      email: 'legal@globalfintech.co.uk',
      phone: '+44 20 7946 0921',
      address: '30 St Mary Axe, London EC3A 8EP, UK',
      taxId: 'GB-884129041',
      website: 'https://globalfintech.example.com',
    },
    {
      name: 'Apex Cybersecurity Partners',
      type: 'VENDOR' as const,
      contactPerson: 'Nathan Brooks',
      email: 'deals@apexsec.com',
      phone: '+1 (617) 555-0188',
      address: '100 Federal St, Boston, MA 02110',
      taxId: 'US-04-9931023',
    },
    {
      name: 'Meridian Strategic Consulting',
      type: 'PARTNER' as const,
      contactPerson: 'Claire Dubois',
      email: 'partnerships@meridianconsulting.com',
      phone: '+1 (212) 555-0174',
      address: '200 Park Ave, New York, NY 10166',
      taxId: 'US-13-7741290',
    },
    {
      name: 'Harborview Commercial Properties',
      type: 'VENDOR' as const,
      contactPerson: 'Gregory Vance',
      email: 'leasing@harborviewprop.com',
      phone: '+1 (415) 555-0123',
      address: '1 Market Plaza, San Francisco, CA 94105',
      taxId: 'US-94-5520192',
    },
  ];

  const cpIds: string[] = [];
  for (const cp of counterpartiesData) {
    const created = await prisma.counterparty.create({
      data: { organizationId: org.id, ...cp },
    });
    cpIds.push(created.id);
  }

  // 9. Sample Contracts covering statuses, departments, categories, and expiration windows
  const dayMs = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const daysFromNow = (d: number) => new Date(now + d * dayMs);

  const sampleContracts = [
    {
      contractNumber: 'ACME-2026-0001',
      title: 'CloudScale Enterprise Cloud Hosting MSA',
      description: 'Multi-year enterprise cloud compute, storage, and dedicated VPC hosting agreement.',
      typeCode: 'MSA',
      deptCode: 'PROCUREMENT',
      cpIndex: 0,
      ownerId: contractMgrId,
      status: 'ACTIVE' as const,
      priority: 'CRITICAL' as const,
      confidentiality: 'CONFIDENTIAL' as const,
      value: 480000,
      effectiveDate: daysFromNow(-340),
      expirationDate: daysFromNow(25), // Triggers 30-day reminder
      signingDate: daysFromNow(-345),
      autoRenew: true,
      tags: ['cloud', 'infrastructure', 'tier-1'],
      law: 'Delaware, USA',
      notice: '60',
      dpa: 'true',
    },
    {
      contractNumber: 'ACME-2026-0002',
      title: 'Global FinTech Enterprise SaaS License & SLA',
      description: 'Annual enterprise platform subscription with 99.99% uptime SLA commitments.',
      typeCode: 'LICENSING',
      deptCode: 'SALES',
      cpIndex: 1,
      ownerId: legalMgrId,
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      confidentiality: 'CONFIDENTIAL' as const,
      value: 325000,
      effectiveDate: daysFromNow(-180),
      expirationDate: daysFromNow(185),
      signingDate: daysFromNow(-185),
      autoRenew: true,
      tags: ['revenue', 'enterprise-client', 'sla'],
      law: 'England & Wales',
      notice: '90',
      dpa: 'true',
    },
    {
      contractNumber: 'ACME-2026-0003',
      title: 'Apex SOC-2 & Penetration Testing SOW',
      description: 'Annual continuous security monitoring, vulnerability management, and penetration testing.',
      typeCode: 'SOW',
      deptCode: 'COMPLIANCE',
      cpIndex: 2,
      ownerId: contractMgrId,
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      confidentiality: 'RESTRICTED' as const,
      value: 95000,
      effectiveDate: daysFromNow(-358),
      expirationDate: daysFromNow(6), // Triggers 7-day reminder
      signingDate: daysFromNow(-360),
      autoRenew: false,
      tags: ['security', 'soc2', 'compliance'],
      law: 'New York, USA',
      notice: '30',
      dpa: 'true',
    },
    {
      contractNumber: 'ACME-2026-0004',
      title: 'Meridian Strategic Alliance & Co-Sell Agreement',
      description: 'Joint go-to-market partnership and referral revenue sharing agreement for North America.',
      typeCode: 'PARTNERSHIP',
      deptCode: 'SALES',
      cpIndex: 3,
      ownerId: adminId,
      status: 'UNDER_REVIEW' as const,
      priority: 'MEDIUM' as const,
      confidentiality: 'CONFIDENTIAL' as const,
      value: 150000,
      effectiveDate: daysFromNow(15),
      expirationDate: daysFromNow(380),
      signingDate: null,
      autoRenew: false,
      tags: ['partnership', 'channel'],
      law: 'New York, USA',
      notice: '45',
      dpa: 'false',
    },
    {
      contractNumber: 'ACME-2026-0005',
      title: 'San Francisco HQ Office Suite 1400 Lease',
      description: 'Commercial office space lease agreement including facilities maintenance addendum.',
      typeCode: 'LEASE',
      deptCode: 'ADMIN',
      cpIndex: 4,
      ownerId: financeMgrId,
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      confidentiality: 'INTERNAL' as const,
      value: 720000,
      effectiveDate: daysFromNow(-300),
      expirationDate: daysFromNow(58), // Triggers 60-day reminder
      signingDate: daysFromNow(-310),
      autoRenew: false,
      tags: ['facilities', 'real-estate'],
      law: 'California, USA',
      notice: '90',
      dpa: 'false',
    },
    {
      contractNumber: 'ACME-2026-0006',
      title: 'Global FinTech Mutual Non-Disclosure Agreement',
      description: 'Standard mutual NDA covering product roadmap and commercial pricing discussions.',
      typeCode: 'NDA',
      deptCode: 'LEGAL',
      cpIndex: 1,
      ownerId: legalMgrId,
      status: 'APPROVED' as const,
      priority: 'LOW' as const,
      confidentiality: 'CONFIDENTIAL' as const,
      value: 0,
      effectiveDate: daysFromNow(-5),
      expirationDate: daysFromNow(85), // Triggers 90-day reminder
      signingDate: daysFromNow(-5),
      autoRenew: false,
      tags: ['nda', 'standard'],
      law: 'Delaware, USA',
      notice: '30',
      dpa: 'false',
    },
    {
      contractNumber: 'ACME-2026-0007',
      title: 'CloudScale Disaster Recovery Addendum Draft',
      description: 'Draft addendum expanding multi-region active-active failover SLAs.',
      typeCode: 'SLA',
      deptCode: 'LEGAL',
      cpIndex: 0,
      ownerId: legalMgrId,
      status: 'DRAFT' as const,
      priority: 'MEDIUM' as const,
      confidentiality: 'CONFIDENTIAL' as const,
      value: 64000,
      effectiveDate: null,
      expirationDate: null,
      signingDate: null,
      autoRenew: false,
      tags: ['draft', 'dr-sla'],
      law: 'Delaware, USA',
      notice: '30',
      dpa: 'true',
    },
    {
      contractNumber: 'ACME-2026-0008',
      title: 'Meridian Q1 Advisory Engagement (Prior Term)',
      description: 'Completed executive advisory consulting agreement.',
      typeCode: 'CONSULTING',
      deptCode: 'MGMT',
      cpIndex: 3,
      ownerId: financeMgrId,
      status: 'EXPIRED' as const,
      priority: 'LOW' as const,
      confidentiality: 'INTERNAL' as const,
      value: 45000,
      effectiveDate: daysFromNow(-400),
      expirationDate: daysFromNow(-35),
      signingDate: daysFromNow(-405),
      autoRenew: false,
      tags: ['consulting', 'completed'],
      law: 'New York, USA',
      notice: '15',
      dpa: 'false',
    },
    {
      contractNumber: 'ACME-2026-0009',
      title: 'Apex Enterprise Incident Retainer',
      description: 'Pending legal review for 24/7 emergency cyber incident response retainer.',
      typeCode: 'VENDOR',
      deptCode: 'PROCUREMENT',
      cpIndex: 2,
      ownerId: contractMgrId,
      status: 'PENDING_REVIEW' as const,
      priority: 'HIGH' as const,
      confidentiality: 'RESTRICTED' as const,
      value: 52000,
      effectiveDate: daysFromNow(10),
      expirationDate: daysFromNow(375),
      signingDate: null,
      autoRenew: true,
      tags: ['security', 'retainer'],
      law: 'Delaware, USA',
      notice: '30',
      dpa: 'true',
    },
    {
      contractNumber: 'ACME-2026-0010',
      title: 'Executive Employment Template Benchmark Review',
      description: 'HR executive compensation and IP assignment master engagement.',
      typeCode: 'EMPLOYMENT',
      deptCode: 'HR',
      cpIndex: 3,
      ownerId: adminId,
      status: 'DRAFT' as const,
      priority: 'MEDIUM' as const,
      confidentiality: 'RESTRICTED' as const,
      value: 185000,
      effectiveDate: null,
      expirationDate: null,
      signingDate: null,
      autoRenew: false,
      tags: ['hr', 'executive'],
      law: 'California, USA',
      notice: '30',
      dpa: 'false',
    },
  ];

  for (const sc of sampleContracts) {
    const contract = await prisma.contract.create({
      data: {
        organizationId: org.id,
        contractNumber: sc.contractNumber,
        title: sc.title,
        description: sc.description,
        contractTypeId: typeMap.get(sc.typeCode)!,
        departmentId: deptMap.get(sc.deptCode)!,
        counterpartyId: cpIds[sc.cpIndex],
        ownerId: sc.ownerId,
        createdById: adminId,
        status: sc.status,
        priority: sc.priority,
        confidentiality: sc.confidentiality,
        contractValue: new Prisma.Decimal(sc.value),
        currency: 'USD',
        effectiveDate: sc.effectiveDate,
        expirationDate: sc.expirationDate,
        signingDate: sc.signingDate,
        autoRenew: sc.autoRenew,
        tags: sc.tags as Prisma.InputJsonValue,
      },
    });

    await prisma.contractCustomFieldValue.createMany({
      data: [
        { contractId: contract.id, fieldId: cfGoverningLaw.id, valueText: sc.law },
        { contractId: contract.id, fieldId: cfNoticeDays.id, valueText: sc.notice },
        { contractId: contract.id, fieldId: cfDpaIncluded.id, valueText: sc.dpa },
      ],
    });

    await prisma.auditLog.create({
      data: {
        organizationId: org.id,
        actorId: adminId,
        action: 'CONTRACT_CREATED',
        entityType: 'Contract',
        entityId: contract.id,
        metadata: {
          contractNumber: contract.contractNumber,
          title: contract.title,
          status: contract.status,
          seeded: true,
        },
      },
    });
  }

  // Trigger expiration sweep to populate realistic upcoming expiration reminders
  await notificationsService.runExpirationReminderSweep(org.id);
  await seedPhase2ForOrganization(org.id);

  console.log('Seed completed successfully for Acme Enterprise Corp (admin@acme-clms.com / Enterprise@123)');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
