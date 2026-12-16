import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import AdmZip from 'adm-zip';
import { createApp } from '../src/app';
import { prisma } from '../src/config/database';
import { evaluateRule } from '../src/utils/rule-evaluator';
import { renderDocxBuffer, renderPdfBuffer } from '../src/modules/drafting/document-renderer';

const app = createApp();

describe('Phase 2 Declarative Rule Engine & DOCX/PDF Fidelity', () => {
  it('evaluates nested AND/OR rules safely without eval', () => {
    const rule = {
      logic: 'AND' as const,
      rules: [
        { field: 'contract_value', operator: 'gt' as const, value: 500000 },
        {
          logic: 'OR' as const,
          rules: [
            { field: 'contract_type', operator: 'eq' as const, value: 'MSA' },
            { field: 'governing_law', operator: 'eq' as const, value: 'International' },
          ],
        },
      ],
    };

    expect(evaluateRule(rule, { contract_value: 600000, contract_type: 'MSA' })).toBe(true);
    expect(evaluateRule(rule, { contract_value: 200000, contract_type: 'MSA' })).toBe(false);
    expect(evaluateRule(rule, { contract_value: 750000, contract_type: 'NDA', governing_law: 'International' })).toBe(true);
  });

  it('generates high-fidelity multi-page DOCX & PDF with headers, footers, tables, numbered clauses, formatting, dynamic fields, and page breaks', async () => {
    const sampleDoc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1, textAlign: 'center' },
          content: [{ type: 'text', text: 'ENTERPRISE MASTER AGREEMENT' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Between ' },
            { type: 'text', marks: [{ type: 'bold' }], text: '{{organization.legal_name}}' },
            { type: 'text', text: ' and ' },
            { type: 'text', marks: [{ type: 'italic' }], text: '{{counterparty.legal_name}}' },
            { type: 'text', text: ' for value {{contract.currency}} {{contract.contract_value}}.' },
          ],
        },
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Scope of Services' }] }],
            },
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Payment Terms' }] }],
            },
          ],
        },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Milestone' }] }] },
                { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Amount' }] }] },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Phase 1' }] }] },
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '$50,000' }] }] },
              ],
            },
          ],
        },
        { type: 'horizontalRule' },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Schedule A — Page 2 Content' }],
        },
      ],
    };

    const vars = {
      'organization.legal_name': 'Acme Enterprise Corp',
      'counterparty.legal_name': 'CloudScale Inc.',
      'contract.currency': 'USD',
      'contract.contract_value': '150,000.00',
    };

    const docxBuf = await renderDocxBuffer({
      title: 'Fidelity Test MSA',
      contractNumber: 'TEST-2026-001',
      headerText: 'Acme Legal Header — {{contract.currency}}',
      footerText: 'Confidential Footer',
      contentJson: sampleDoc,
      variables: vars,
      clauseSnapshots: [
        { titleSnapshot: 'Governing Law', renderedContent: 'Governed by Delaware law.' },
      ],
    });

    // Validate genuine OOXML structure via AdmZip
    const zip = new AdmZip(docxBuf);
    const entryNames = zip.getEntries().map((e) => e.entryName);
    expect(entryNames).toContain('word/document.xml');
    expect(entryNames.some((n) => n.startsWith('word/header'))).toBe(true);
    expect(entryNames.some((n) => n.startsWith('word/footer'))).toBe(true);

    const docXml = zip.readAsText('word/document.xml');
    expect(docXml).toContain('Acme Enterprise Corp');
    expect(docXml).toContain('CloudScale Inc.');
    expect(docXml).toContain('150,000.00');
    expect(docXml).toContain('<w:tbl>');
    expect(docXml).toContain('<w:numPr>');
    expect(docXml).toContain('<w:b/>');
    expect(docXml).toContain('<w:i/>');
    expect(docXml).toContain('w:type="page"');
    expect(docXml).toContain('Governing Law');

    const pdfBuf = await renderPdfBuffer({
      title: 'Fidelity Test MSA',
      contractNumber: 'TEST-2026-001',
      headerText: 'Acme Legal Header',
      footerText: 'Confidential Footer',
      contentJson: sampleDoc,
      variables: vars,
      clauseSnapshots: [
        { titleSnapshot: 'Governing Law', renderedContent: 'Governed by Delaware law.' },
      ],
    });

    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    const pdfStr = pdfBuf.toString('latin1');
    const pageMatches = pdfStr.match(/\/Type\s*\/Page\b/g) || [];
    expect(pageMatches.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Phase 2 End-to-End Integration Scenarios (1-18)', () => {
  let orgAToken = '';
  let orgBToken = '';
  let viewerToken = '';
  let orgAUserId = '';
  let ndaTypeId = '';
  let counterpartyId = '';
  let deptId = '';

  let templateId = '';
  let templateVerId = '';
  let formId = '';
  let formVerId = '';
  let clauseId = '';
  let clauseVerId = '';
  let variantClauseId = '';
  let workflowId = '';
  let workflowVerId = '';
  let requestId = '';
  let contractId = '';
  let draftId = '';
  let taskId = '';
  let workflowInstanceId = '';

  beforeAll(async () => {
    await prisma.$connect();

    const ts = Date.now();
    const regA = await request(app)
      .post('/api/v1/auth/register-organization')
      .send({
        organizationName: `Phase2 Alpha ${ts}`,
        defaultCurrency: 'USD',
        firstName: 'Ada',
        lastName: 'Admin',
        email: `p2-alpha-${ts}@test.local`,
        password: 'Password123',
      });
    orgAToken = regA.body.data.accessToken;
    orgAUserId = regA.body.data.user.id;

    const regB = await request(app)
      .post('/api/v1/auth/register-organization')
      .send({
        organizationName: `Phase2 Beta ${ts}`,
        defaultCurrency: 'USD',
        firstName: 'Bob',
        lastName: 'Beta',
        email: `p2-beta-${ts}@test.local`,
        password: 'Password123',
      });
    orgBToken = regB.body.data.accessToken;

    // Create Viewer in Org A
    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${orgAToken}`);
    const viewerRole = rolesRes.body.data.find((r: any) => r.name === 'Viewer');
    const viewerEmail = `p2-viewer-${ts}@test.local`;
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        email: viewerEmail,
        firstName: 'Vic',
        lastName: 'Viewer',
        password: 'Password123',
        roleIds: [viewerRole.id],
      });
    const loginV = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: viewerEmail, password: 'Password123' });
    viewerToken = loginV.body.data.accessToken;

    const [typesRes, deptsRes, cpRes] = await Promise.all([
      request(app).get('/api/v1/contract-types').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/departments').set('Authorization', `Bearer ${orgAToken}`),
      request(app)
        .post('/api/v1/counterparties')
        .set('Authorization', `Bearer ${orgAToken}`)
        .send({ name: 'Acme Vendor Inc', type: 'VENDOR', email: 'deals@acmevendor.test' }),
    ]);

    ndaTypeId = typesRes.body.data.find((t: any) => t.code === 'NDA').id;
    deptId = deptsRes.body.data[0].id;
    counterpartyId = cpRes.body.data.id;
  });

  it('Scenarios 1-3 & 17: Publish Template, Form, Clause + Immutability & RBAC', async () => {
    // 1. Create & publish template
    const tplRes = await request(app)
      .post('/api/v1/templates')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'P2 Mutual NDA Template',
        code: 'P2_NDA_TPL',
        contractTypeId: ndaTypeId,
        headerText: '{{organization.legal_name}} NDA',
        footerText: 'Confidential',
        contentJson: {
          type: 'doc',
          content: [
            { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'MUTUAL NDA' }] },
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Between {{organization.legal_name}} and {{counterparty.legal_name}}.' }],
            },
          ],
        },
      });
    expect(tplRes.status).toBe(201);
    templateId = tplRes.body.data.id;
    templateVerId = tplRes.body.data.versions[0].id;

    // Unauthorized Viewer cannot publish
    const unauthPub = await request(app)
      .post(`/api/v1/templates/${templateId}/versions/${templateVerId}/status`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ status: 'PUBLISHED' });
    expect(unauthPub.status).toBe(403);

    const pubTpl = await request(app)
      .post(`/api/v1/templates/${templateId}/versions/${templateVerId}/status`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ status: 'PUBLISHED' });
    expect(pubTpl.status).toBe(200);

    // Editing published template version is blocked (immutable)
    const editPub = await request(app)
      .patch(`/api/v1/templates/${templateId}/versions/${templateVerId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ contentJson: { type: 'doc', content: [] } });
    expect(editPub.status).toBe(400);

    // 2. Create & publish Dynamic Form with conditional rule
    const formRes = await request(app)
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'P2 NDA Form',
        code: 'P2_NDA_FORM',
        fields: [
          { fieldKey: 'purpose', label: 'Purpose', fieldType: 'SHORT_TEXT', isRequired: true, displayOrder: 0 },
          {
            fieldKey: 'jurisdiction',
            label: 'Jurisdiction',
            fieldType: 'DROPDOWN',
            isRequired: true,
            options: [{ label: 'USA', value: 'USA' }, { label: 'International', value: 'International' }],
            displayOrder: 1,
          },
          {
            fieldKey: 'intl_notes',
            label: 'International Export Notes',
            fieldType: 'SHORT_TEXT',
            isRequired: true,
            visibilityRule: { field: 'jurisdiction', operator: 'eq', value: 'International' },
            displayOrder: 2,
          },
        ],
      });
    expect(formRes.status).toBe(201);
    formId = formRes.body.data.id;
    formVerId = formRes.body.data.versions[0].id;

    const pubForm = await request(app)
      .post(`/api/v1/forms/${formId}/versions/${formVerId}/publish`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(pubForm.status).toBe(200);

    // 3. Clause Library: categories + clause + variant + publish
    const catsRes = await request(app)
      .get('/api/v1/clauses/categories')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(catsRes.status).toBe(200);
    const catId = catsRes.body.data[0].id;

    const clRes = await request(app)
      .post('/api/v1/clauses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        categoryId: catId,
        code: 'P2_CONF_1',
        title: 'Standard Confidentiality Clause',
        contentText: 'Confidential information for {{counterparty.legal_name}} remains protected for 3 years.',
      });
    expect(clRes.status).toBe(201);
    clauseId = clRes.body.data.id;
    clauseVerId = clRes.body.data.versions[0].id;

    const pubCl = await request(app)
      .post(`/api/v1/clauses/${clauseId}/versions/${clauseVerId}/publish`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(pubCl.status).toBe(200);

    const varRes = await request(app)
      .post('/api/v1/clauses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        categoryId: catId,
        parentClauseId: clauseId,
        code: 'P2_CONF_VAR',
        title: 'Extended 5-Year Confidentiality Variant',
        clauseType: 'VARIANT',
        contentText: 'Confidential information remains protected for five (5) years.',
      });
    expect(varRes.status).toBe(201);
    variantClauseId = varRes.body.data.id;
    await request(app)
      .post(`/api/v1/clauses/${variantClauseId}/versions/${varRes.body.data.versions[0].id}/publish`)
      .set('Authorization', `Bearer ${orgAToken}`);
  });

  it('Scenarios 4-8 & 18: Configure Contract Type, Submit Request, Duplicate Protection, Start Workflow & Tasks', async () => {
    // Create & publish workflow
    const wfRes = await request(app)
      .post('/api/v1/workflows')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'P2 NDA Workflow',
        code: 'P2_NDA_WF',
        steps: [
          { stepKey: 'start', name: 'Start', stepType: 'START', positionX: 0, positionY: 0, displayOrder: 0 },
          {
            stepKey: 'draft',
            name: 'Draft NDA',
            stepType: 'DRAFTING_TASK',
            assignmentType: 'SPECIFIC_USER',
            assignmentConfig: { userId: orgAUserId },
            dueDays: 3,
            positionX: 200,
            positionY: 0,
            displayOrder: 1,
          },
          { stepKey: 'end', name: 'Done', stepType: 'END', positionX: 400, positionY: 0, displayOrder: 2 },
        ],
        transitions: [
          { sourceStepKey: 'start', targetStepKey: 'draft', label: 'Go' },
          { sourceStepKey: 'draft', targetStepKey: 'end', label: 'Complete' },
        ],
      });
    expect(wfRes.status).toBe(201);
    workflowId = wfRes.body.data.id;
    workflowVerId = wfRes.body.data.versions[0].id;

    const pubWf = await request(app)
      .post(`/api/v1/workflows/${workflowId}/versions/${workflowVerId}/publish`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(pubWf.status).toBe(200);

    // Configure NDA ContractType defaults
    const cfgRes = await request(app)
      .patch(`/api/v1/contract-types/${ndaTypeId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        defaultFormId: formId,
        defaultTemplateId: templateId,
        defaultWorkflowId: workflowId,
        defaultClauseIds: [clauseId],
      });
    expect(cfgRes.status).toBe(200);

    // Create draft request missing conditional intl_notes when International -> fail validation on submit
    const draftReq = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        title: 'Vendor NDA Request',
        contractTypeId: ndaTypeId,
        counterpartyId,
        departmentId: deptId,
        estimatedValue: 25000,
        formValues: { purpose: 'Evaluate SaaS', jurisdiction: 'International' },
      });
    expect(draftReq.status).toBe(201);
    requestId = draftReq.body.data.id;

    const failSubmit = await request(app)
      .post(`/api/v1/requests/${requestId}/submit`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({});
    expect(failSubmit.status).toBe(400);

    // Valid submit with idempotency key
    const idem = `idem-${Date.now()}`;
    const submitRes = await request(app)
      .post(`/api/v1/requests/${requestId}/submit`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        idempotencyKey: idem,
        formValues: {
          purpose: 'Evaluate SaaS',
          jurisdiction: 'International',
          intl_notes: 'Standard SCCs',
        },
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('IN_DRAFTING');
    expect(submitRes.body.data.contract).toBeTruthy();
    expect(submitRes.body.data.contract.status).toBe('DRAFT'); // Repository contract starts as DRAFT
    contractId = submitRes.body.data.contract.id;
    workflowInstanceId = submitRes.body.data.workflowInstances[0].id;

    // Duplicate submission without matching idempotencyKey blocked
    const dupSubmit = await request(app)
      .post(`/api/v1/requests/${requestId}/submit`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ idempotencyKey: 'different-key' });
    expect(dupSubmit.status).toBe(409);

    // Verify task created & assigned
    const tasksRes = await request(app)
      .get('/api/v1/tasks?scope=mine')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(tasksRes.status).toBe(200);
    expect(tasksRes.body.data.length).toBeGreaterThanOrEqual(1);
    taskId = tasksRes.body.data[0].id;
  });

  it('Scenarios 9-16: Drafting Workspace, Immutable Clause Snapshots, DOCX/PDF Generation, Draft Versions, Completion & Isolation', async () => {
    // Initialize draft from published template
    const initRes = await request(app)
      .post(`/api/v1/drafts/contract/${contractId}/initialize`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ templateVersionId: templateVerId });
    expect(initRes.status).toBe(201);
    draftId = initRes.body.data.draft.id;
    expect(initRes.body.data.clauseInstances.length).toBe(1);
    const snapshotTextBefore = initRes.body.data.clauseInstances[0].renderedContent;
    const instanceId = initRes.body.data.clauseInstances[0].id;

    // Modify clause library with new draft & publish v2 -> existing contract snapshot must remain unchanged!
    const newClVer = await request(app)
      .post(`/api/v1/clauses/${clauseId}/versions`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({});
    await request(app)
      .patch(`/api/v1/clauses/${clauseId}/versions/${newClVer.body.data.id}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ contentText: 'TOTALLY DIFFERENT NEW LIBRARY TEXT v2' });
    await request(app)
      .post(`/api/v1/clauses/${clauseId}/versions/${newClVer.body.data.id}/publish`)
      .set('Authorization', `Bearer ${orgAToken}`);

    const wsAfterLibEdit = await request(app)
      .get(`/api/v1/drafts/contract/${contractId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(wsAfterLibEdit.body.data.clauseInstances[0].renderedContent).toBe(snapshotTextBefore);

    // Replace clause with variant
    const replaceRes = await request(app)
      .patch(`/api/v1/drafts/${draftId}/clauses/${instanceId}/replace`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ clauseId: variantClauseId });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.renderedContent).toContain('five (5) years');

    // Generate DOCX and PDF and verify both save to repository
    const docxGen = await request(app)
      .post(`/api/v1/drafts/${draftId}/generate`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ format: 'DOCX', saveToRepository: true });
    expect(docxGen.status).toBe(201);
    expect(docxGen.body.data.contractVersionId).toBeTruthy();

    const pdfGen = await request(app)
      .post(`/api/v1/drafts/${draftId}/generate`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ format: 'PDF', saveToRepository: true });
    expect(pdfGen.status).toBe(201);

    // Download generated PDF record
    const dlPdf = await request(app)
      .get(`/api/v1/drafts/generation-records/${pdfGen.body.data.id}/download`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(dlPdf.status).toBe(200);
    expect(dlPdf.body.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Edit draft to create version 2, verify v1 preserved
    const saveV2 = await request(app)
      .patch(`/api/v1/drafts/${draftId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        contentJson: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Edited Draft Version 2' }] }],
        },
        changeSummary: 'Commercial redline edits',
        createNewVersion: true,
      });
    expect(saveV2.status).toBe(200);
    expect(saveV2.body.data.draft.versions.length).toBe(2);

    // Verify repository documents list includes generated DOCX & PDF
    const repoDocs = await request(app)
      .get(`/api/v1/contracts/${contractId}/documents`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(repoDocs.status).toBe(200);
    expect(repoDocs.body.data.length).toBe(2);

    // Complete task -> workflow reaches COMPLETED
    const compTask = await request(app)
      .post(`/api/v1/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ completionNote: 'Drafting and generation completed' });
    expect(compTask.status).toBe(200);

    const wfState = await request(app)
      .get(`/api/v1/workflows/instances/${workflowInstanceId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(wfState.status).toBe(200);
    expect(wfState.body.data.status).toBe('COMPLETED');

    // Scenario 16: Organization isolation — Org B gets 404
    const isoReq = await request(app)
      .get(`/api/v1/requests/${requestId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(isoReq.status).toBe(404);

    const isoDraft = await request(app)
      .get(`/api/v1/drafts/contract/${contractId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(isoDraft.status).toBe(404);
  });
});
