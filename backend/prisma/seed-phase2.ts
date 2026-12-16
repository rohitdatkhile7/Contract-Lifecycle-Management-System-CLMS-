import { prisma } from '../src/config/database';
import { DEFAULT_ROLES, PERMISSION_CATALOG } from '../src/constants/permissions';
import { DEFAULT_CLAUSE_CATEGORIES } from '../src/modules/clauses/clauses.service';
import { clausesService } from '../src/modules/clauses/clauses.service';
import { formsService } from '../src/modules/forms/forms.service';
import { templatesService } from '../src/modules/templates/templates.service';
import { workflowsService } from '../src/modules/workflows/workflows.service';

export async function seedPhase2ForOrganization(organizationId: string) {
  // 1. Ensure all permissions exist & sync system roles
  for (const perm of PERMISSION_CATALOG) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }
  const allPerms = await prisma.permission.findMany();
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  const orgRoles = await prisma.role.findMany({ where: { organizationId, isSystem: true } });
  for (const role of orgRoles) {
    const def = DEFAULT_ROLES.find((d) => d.name === role.name);
    if (!def) continue;
    const desiredIds = def.permissions
      .map((c) => permByCode.get(c))
      .filter((id): id is string => Boolean(id));
    await prisma.rolePermission.createMany({
      data: desiredIds.map((permissionId) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }

  // Check if Phase 2 seed already exists for this org
  const existingTemplateCount = await prisma.documentTemplate.count({ where: { organizationId } });
  if (existingTemplateCount > 0) {
    return;
  }

  const adminUser = await prisma.user.findFirst({
    where: { organizationId, isActive: true },
    orderBy: { createdAt: 'asc' },
  });
  if (!adminUser) return;

  const legalManager =
    (await prisma.user.findFirst({
      where: { organizationId, email: 'legal.manager@acme-clms.com' },
    })) || adminUser;

  const contractManager =
    (await prisma.user.findFirst({
      where: { organizationId, email: 'contract.manager@acme-clms.com' },
    })) || adminUser;

  // 2. Clause Categories & Library
  const catCount = await prisma.clauseCategory.count({ where: { organizationId } });
  if (catCount === 0) {
    await prisma.clauseCategory.createMany({
      data: DEFAULT_CLAUSE_CATEGORIES.map((c) => ({ organizationId, ...c })),
      skipDuplicates: true,
    });
  }
  const categories = await prisma.clauseCategory.findMany({ where: { organizationId } });
  const catByCode = new Map(categories.map((c) => [c.code, c.id]));

  const payNet30 = await clausesService.create(organizationId, adminUser.id, {
    categoryId: catByCode.get('PAYMENT_TERMS')!,
    code: 'PAY_NET_30',
    title: 'Payment Terms — Standard Net 30',
    description: 'Standard enterprise payment schedule within 30 days of undisputed invoice.',
    clauseType: 'STANDARD',
    jurisdiction: 'Global',
    riskLevel: 'LOW',
    applicableContractTypes: ['MSA', 'SOW', 'VENDOR'],
    contentText:
      'Counterparty ({{counterparty.legal_name}}) shall invoice {{organization.legal_name}} monthly in {{contract.currency}}. Undisputed invoices are payable Net thirty (30) calendar days from receipt.',
  });
  await clausesService.publishVersion(organizationId, payNet30.id, payNet30.versions[0].id, adminUser.id);

  const payNet60 = await clausesService.create(organizationId, adminUser.id, {
    categoryId: catByCode.get('PAYMENT_TERMS')!,
    parentClauseId: payNet30.id,
    code: 'PAY_NET_60',
    title: 'Payment Terms — Extended Net 60',
    description: 'Extended 60-day payment term variant for large enterprise agreements.',
    clauseType: 'VARIANT',
    jurisdiction: 'Global',
    riskLevel: 'MEDIUM',
    applicableContractTypes: ['MSA', 'VENDOR'],
    contentText:
      'Undisputed invoices issued under {{contract.reference_number}} shall be payable within sixty (60) calendar days of receipt via electronic wire transfer.',
  });
  await clausesService.publishVersion(organizationId, payNet60.id, payNet60.versions[0].id, adminUser.id);

  const confMutual = await clausesService.create(organizationId, adminUser.id, {
    categoryId: catByCode.get('CONFIDENTIALITY')!,
    code: 'CONF_MUTUAL_STD',
    title: 'Mutual Confidentiality & Non-Disclosure',
    description: 'Standard bilateral protection of proprietary and commercial information.',
    clauseType: 'STANDARD',
    jurisdiction: 'Delaware, USA',
    riskLevel: 'LOW',
    applicableContractTypes: ['NDA', 'MSA', 'PARTNERSHIP'],
    contentText:
      'Each Party agrees to hold the Disclosing Party’s Confidential Information in strict confidence for a period of three (3) years following expiration or termination of {{contract.title}}.',
  });
  await clausesService.publishVersion(organizationId, confMutual.id, confMutual.versions[0].id, adminUser.id);

  const lolCapped = await clausesService.create(organizationId, adminUser.id, {
    categoryId: catByCode.get('LIMITATION_OF_LIABILITY')!,
    code: 'LOL_12M_CAP',
    title: 'Limitation of Liability (12-Month Fee Cap)',
    description: 'Caps aggregate direct damages at fees paid over the prior 12 months.',
    clauseType: 'STANDARD',
    jurisdiction: 'Delaware, USA',
    riskLevel: 'MEDIUM',
    applicableContractTypes: ['MSA', 'SLA', 'LICENSING'],
    contentText:
      'EXCEPT FOR INDEMNIFICATION OR BREACH OF CONFIDENTIALITY, NEITHER PARTY’S AGGREGATE LIABILITY SHALL EXCEED THE FEES PAID OR PAYABLE UNDER THIS AGREEMENT IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.',
  });
  await clausesService.publishVersion(organizationId, lolCapped.id, lolCapped.versions[0].id, adminUser.id);

  const govLaw = await clausesService.create(organizationId, adminUser.id, {
    categoryId: catByCode.get('GOVERNING_LAW')!,
    code: 'GOV_DELAWARE',
    title: 'Governing Law — State of Delaware',
    description: 'Standard Delaware governing law and venue clause.',
    clauseType: 'STANDARD',
    jurisdiction: 'Delaware, USA',
    riskLevel: 'LOW',
    applicableContractTypes: ['NDA', 'MSA', 'SOW', 'VENDOR'],
    contentText:
      'This Agreement shall be governed by and construed in accordance with the laws of {{contract.governing_law}}, without regard to conflict-of-law principles.',
  });
  await clausesService.publishVersion(organizationId, govLaw.id, govLaw.versions[0].id, adminUser.id);

  // 3. Dynamic Request Forms
  const ndaForm = await formsService.create(organizationId, adminUser.id, {
    name: 'Standard NDA Intake Form',
    code: 'NDA_INTAKE_FORM',
    description: 'Self-service business intake for mutual or unilateral NDAs.',
    fields: [
      {
        fieldKey: 'nda_purpose',
        label: 'Business Purpose',
        fieldType: 'LONG_TEXT',
        placeholder: 'Describe the partnership, evaluation, or vendor discussion...',
        isRequired: true,
        isReadOnly: false,
        validationRules: {},
        options: [],
        displayOrder: 0,
        variableMapping: 'contract.description',
      },
      {
        fieldKey: 'nda_direction',
        label: 'NDA Structure',
        fieldType: 'RADIO',
        isRequired: true,
        isReadOnly: false,
        defaultValue: 'Mutual',
        validationRules: {},
        options: [
          { label: 'Mutual NDA', value: 'Mutual' },
          { label: 'Unilateral (Disclosing)', value: 'Unilateral' },
        ],
        displayOrder: 1,
      },
      {
        fieldKey: 'governing_law',
        label: 'Governing Law',
        fieldType: 'DROPDOWN',
        isRequired: true,
        isReadOnly: false,
        defaultValue: 'Delaware, USA',
        validationRules: {},
        options: [
          { label: 'Delaware, USA', value: 'Delaware, USA' },
          { label: 'California, USA', value: 'California, USA' },
          { label: 'International (England & Wales)', value: 'International' },
        ],
        displayOrder: 2,
        variableMapping: 'contract.governing_law',
      },
      {
        fieldKey: 'international_compliance_note',
        label: 'Cross-Border Data & Export Note',
        fieldType: 'SHORT_TEXT',
        placeholder: 'Specify cross-border data transfer requirements...',
        isRequired: false,
        isReadOnly: false,
        validationRules: {},
        options: [],
        visibilityRule: { field: 'governing_law', operator: 'eq', value: 'International' },
        displayOrder: 3,
      },
    ],
    logicRules: [],
  });
  await formsService.publishVersion(organizationId, ndaForm.id, ndaForm.versions[0].id, adminUser.id);

  const msaForm = await formsService.create(organizationId, adminUser.id, {
    name: 'Enterprise MSA & Vendor Intake Form',
    code: 'MSA_INTAKE_FORM',
    description: 'Dynamic procurement and commercial intake with value-based conditional fields.',
    fields: [
      {
        fieldKey: 'business_justification',
        label: 'Commercial Scope & Objectives',
        fieldType: 'LONG_TEXT',
        isRequired: true,
        isReadOnly: false,
        validationRules: {},
        options: [],
        displayOrder: 0,
      },
      {
        fieldKey: 'payment_terms',
        label: 'Requested Payment Terms',
        fieldType: 'DROPDOWN',
        isRequired: true,
        isReadOnly: false,
        defaultValue: 'Net 30',
        validationRules: {},
        options: [
          { label: 'Net 30', value: 'Net 30' },
          { label: 'Net 45', value: 'Net 45' },
          { label: 'Net 60', value: 'Net 60' },
        ],
        displayOrder: 1,
        variableMapping: 'contract.payment_terms',
      },
      {
        fieldKey: 'estimated_spend',
        label: 'Estimated Annual Contract Value (USD)',
        fieldType: 'CURRENCY',
        isRequired: true,
        isReadOnly: false,
        validationRules: {},
        options: [],
        displayOrder: 2,
      },
      {
        fieldKey: 'executive_sponsor',
        label: 'Executive Sponsor (Required > $500k)',
        fieldType: 'SHORT_TEXT',
        placeholder: 'VP or C-Level sponsor name',
        isRequired: true,
        isReadOnly: false,
        validationRules: {},
        options: [],
        visibilityRule: { field: 'estimated_spend', operator: 'gt', value: 500000 },
        displayOrder: 3,
      },
    ],
    logicRules: [],
  });
  await formsService.publishVersion(organizationId, msaForm.id, msaForm.versions[0].id, adminUser.id);

  // 4. Document Templates
  const ndaType = await prisma.contractType.findFirst({ where: { organizationId, code: 'NDA' } });
  const msaType = await prisma.contractType.findFirst({ where: { organizationId, code: 'MSA' } });

  const ndaTemplate = await templatesService.create(organizationId, adminUser.id, {
    name: 'Standard Mutual Non-Disclosure Agreement',
    code: 'STD_MUTUAL_NDA_TPL',
    description: 'Legal-approved mutual NDA template with smart party & governing law fields.',
    contractTypeId: ndaType?.id ?? null,
    headerText: '{{organization.legal_name}} — Mutual NDA ({{contract.reference_number}})',
    footerText: 'Confidential — {{organization.name}} & {{counterparty.legal_name}}',
    clauseIds: [confMutual.id, govLaw.id],
    contentJson: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1, textAlign: 'center' },
          content: [{ type: 'text', text: 'MUTUAL NON-DISCLOSURE AGREEMENT' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'This Mutual Non-Disclosure Agreement ("Agreement") is entered into as of {{contract.effective_date}} ("Effective Date") by and between ',
            },
            { type: 'text', marks: [{ type: 'bold' }], text: '{{organization.legal_name}}' },
            { type: 'text', text: ', located at {{organization.address}}, and ' },
            { type: 'text', marks: [{ type: 'bold' }], text: '{{counterparty.legal_name}}' },
            { type: 'text', text: ', located at {{counterparty.address}}.' },
          ],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: '1. Purpose & Term' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'The Parties wish to explore a potential business relationship regarding {{contract.title}} (Ref: {{contract.reference_number}}). This Agreement shall remain in effect until {{contract.expiration_date}}.',
            },
          ],
        },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Party' }] }] },
                { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Legal Entity' }] }] },
                { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Tax / Reg ID' }] }] },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Disclosing / Receiving' }] }] },
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '{{organization.legal_name}}' }] }] },
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '{{organization.tax_id}}' }] }] },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Counterparty' }] }] },
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '{{counterparty.legal_name}}' }] }] },
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '{{counterparty.tax_id}}' }] }] },
              ],
            },
          ],
        },
      ],
    },
  });
  await templatesService.transitionStatus(
    organizationId,
    ndaTemplate.id,
    ndaTemplate.versions[0].id,
    adminUser.id,
    'PUBLISHED'
  );

  const msaTemplate = await templatesService.create(organizationId, adminUser.id, {
    name: 'Enterprise Master Service Agreement (MSA)',
    code: 'ENTERPRISE_MSA_TPL',
    description: 'Comprehensive commercial MSA template with financial schedules and standard legal clauses.',
    contractTypeId: msaType?.id ?? null,
    headerText: '{{contract.title}} | {{contract.reference_number}}',
    footerText: 'Strictly Confidential — {{organization.legal_name}}',
    clauseIds: [payNet30.id, confMutual.id, lolCapped.id, govLaw.id],
    contentJson: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1, textAlign: 'center' },
          content: [{ type: 'text', text: 'MASTER SERVICES AGREEMENT' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Contract Reference: {{contract.reference_number}} | Total Contract Value: {{contract.currency}} {{contract.contract_value}} | Payment Terms: {{contract.payment_terms}}.',
            },
          ],
        },
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Services: Counterparty ({{counterparty.legal_name}}) shall provide enterprise services in accordance with Statements of Work executed hereunder.',
                    },
                  ],
                },
              ],
            },
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Term: Effective {{contract.effective_date}} through {{contract.expiration_date}}.',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  });
  await templatesService.transitionStatus(
    organizationId,
    msaTemplate.id,
    msaTemplate.versions[0].id,
    adminUser.id,
    'PUBLISHED'
  );

  // 5. Visual Workflows
  const ndaWorkflow = await workflowsService.create(organizationId, adminUser.id, {
    name: 'Standard NDA Drafting Workflow',
    code: 'STD_NDA_DRAFT_WF',
    description: 'Automated intake validation, legal drafting task, and generation readiness.',
    steps: [
      {
        stepKey: 'start',
        name: 'Request Received',
        stepType: 'START',
        assignmentType: 'REQUESTER',
        positionX: 60,
        positionY: 160,
        displayOrder: 0,
      },
      {
        stepKey: 'validate',
        name: 'Validate Intake Data',
        stepType: 'INTAKE_VALIDATION',
        assignmentType: 'CONTRACT_OWNER',
        positionX: 280,
        positionY: 160,
        displayOrder: 1,
      },
      {
        stepKey: 'draft_task',
        name: 'Draft & Generate NDA',
        stepType: 'DRAFTING_TASK',
        instructions: 'Review counterparty entity details, apply Mutual NDA template, and generate PDF/DOCX.',
        assignmentType: 'SPECIFIC_USER',
        assignmentConfig: { userId: legalManager.id },
        dueDays: 3,
        positionX: 520,
        positionY: 160,
        displayOrder: 2,
      },
      {
        stepKey: 'end',
        name: 'Ready for Review',
        stepType: 'END',
        assignmentType: 'CONTRACT_OWNER',
        positionX: 780,
        positionY: 160,
        displayOrder: 3,
      },
    ],
    transitions: [
      { sourceStepKey: 'start', targetStepKey: 'validate', label: 'Start' },
      { sourceStepKey: 'validate', targetStepKey: 'draft_task', label: 'Valid' },
      { sourceStepKey: 'draft_task', targetStepKey: 'end', label: 'Draft Complete' },
    ],
  });
  await workflowsService.publishVersion(
    organizationId,
    ndaWorkflow.id,
    ndaWorkflow.versions[0].id,
    adminUser.id
  );

  const msaWorkflow = await workflowsService.create(organizationId, adminUser.id, {
    name: 'Value-Routed Enterprise Drafting Workflow',
    code: 'VALUE_ROUTED_MSA_WF',
    description: 'Routes high-value (> $500k) contracts to Legal Manager and standard contracts to Contract Manager.',
    steps: [
      {
        stepKey: 'start',
        name: 'Start',
        stepType: 'START',
        assignmentType: 'REQUESTER',
        positionX: 40,
        positionY: 200,
        displayOrder: 0,
      },
      {
        stepKey: 'branch_value',
        name: 'Check Value > $500k',
        stepType: 'CONDITIONAL_BRANCH',
        assignmentType: 'CONTRACT_OWNER',
        positionX: 260,
        positionY: 200,
        displayOrder: 1,
      },
      {
        stepKey: 'senior_draft',
        name: 'Senior Legal Drafting Task',
        stepType: 'DRAFTING_TASK',
        instructions: 'High-value agreement (> $500k): insert capped liability & extended payment clauses.',
        assignmentType: 'SPECIFIC_USER',
        assignmentConfig: { userId: legalManager.id },
        dueDays: 5,
        positionX: 520,
        positionY: 90,
        displayOrder: 2,
      },
      {
        stepKey: 'standard_draft',
        name: 'Standard Commercial Drafting',
        stepType: 'DRAFTING_TASK',
        instructions: 'Assemble standard MSA draft from published template and generate DOCX.',
        assignmentType: 'SPECIFIC_USER',
        assignmentConfig: { userId: contractManager.id },
        dueDays: 5,
        positionX: 520,
        positionY: 300,
        displayOrder: 3,
      },
      {
        stepKey: 'end',
        name: 'Drafting Stage Complete',
        stepType: 'END',
        assignmentType: 'CONTRACT_OWNER',
        positionX: 780,
        positionY: 200,
        displayOrder: 4,
      },
    ],
    transitions: [
      { sourceStepKey: 'start', targetStepKey: 'branch_value', label: 'Evaluate' },
      {
        sourceStepKey: 'branch_value',
        targetStepKey: 'senior_draft',
        label: 'Value > $500,000',
        priority: 0,
        conditionRule: { field: 'contract_value', operator: 'gt', value: 500000 },
      },
      {
        sourceStepKey: 'branch_value',
        targetStepKey: 'standard_draft',
        label: 'Standard Value',
        priority: 1,
      },
      { sourceStepKey: 'senior_draft', targetStepKey: 'end', label: 'Done' },
      { sourceStepKey: 'standard_draft', targetStepKey: 'end', label: 'Done' },
    ],
  });
  await workflowsService.publishVersion(
    organizationId,
    msaWorkflow.id,
    msaWorkflow.versions[0].id,
    adminUser.id
  );

  // 6. Link ContractTypes to default Form, Template, Workflow, Clauses
  if (ndaType) {
    await prisma.contractType.update({
      where: { id: ndaType.id },
      data: {
        category: 'CONFIDENTIALITY',
        defaultFormId: ndaForm.id,
        defaultTemplateId: ndaTemplate.id,
        defaultWorkflowId: ndaWorkflow.id,
        defaultClauseIds: [confMutual.id, govLaw.id],
      },
    });
  }
  if (msaType) {
    await prisma.contractType.update({
      where: { id: msaType.id },
      data: {
        category: 'COMMERCIAL',
        defaultFormId: msaForm.id,
        defaultTemplateId: msaTemplate.id,
        defaultWorkflowId: msaWorkflow.id,
        defaultClauseIds: [payNet30.id, confMutual.id, lolCapped.id, govLaw.id],
      },
    });
  }
}
