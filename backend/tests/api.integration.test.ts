import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/database';

const app = createApp();

describe('Enterprise CLMS Phase 1 API Integration Tests', () => {
  let orgAAdminToken = '';
  let orgARefreshToken = '';
  let orgAContractId = '';
  let orgADocumentId = '';
  let orgACounterpartyId = '';
  let orgBToken = '';
  let viewerToken = '';

  beforeAll(async () => {
    await prisma.$connect();
  });

  it('TC-01: Registers a new organization with default roles, departments, and contract types', async () => {
    const email = `admin-${Date.now()}@org-alpha.test`;
    const res = await request(app)
      .post('/api/v1/auth/register-organization')
      .send({
        organizationName: `Alpha Legal Corp ${Date.now()}`,
        industry: 'Technology',
        defaultCurrency: 'USD',
        firstName: 'Alice',
        lastName: 'Admin',
        email,
        password: 'Password123',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.permissions).toContain('contracts:create');
    expect(res.body.data.user.permissions).toContain('audit:read');

    orgAAdminToken = res.body.data.accessToken;
    orgARefreshToken = res.body.data.refreshToken;
  });

  it('TC-03: Rotates refresh token and detects replay attacks', async () => {
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: orgARefreshToken });

    expect(refreshRes.status).toBe(200);
    const newAccess = refreshRes.body.data.accessToken;
    const newRefresh = refreshRes.body.data.refreshToken;
    expect(newRefresh).not.toBe(orgARefreshToken);

    // Reusing old refresh token should fail with 401
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: orgARefreshToken });
    expect(replayRes.status).toBe(401);

    // Re-login after replay revokes session
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${newAccess}`);
    expect(meRes.status).toBe(401);

    // Register fresh org A & org B for clean subsequent tests
    const regA = await request(app)
      .post('/api/v1/auth/register-organization')
      .send({
        organizationName: `Alpha Test Org ${Date.now()}`,
        defaultCurrency: 'USD',
        firstName: 'Alice',
        lastName: 'Alpha',
        email: `alice-${Date.now()}@alpha.test`,
        password: 'Password123',
      });
    orgAAdminToken = regA.body.data.accessToken;

    const regB = await request(app)
      .post('/api/v1/auth/register-organization')
      .send({
        organizationName: `Beta Test Org ${Date.now()}`,
        defaultCurrency: 'EUR',
        firstName: 'Bob',
        lastName: 'Beta',
        email: `bob-${Date.now()}@beta.test`,
        password: 'Password123',
      });
    orgBToken = regB.body.data.accessToken;
  });

  it('TC-05: Enforces configurable RBAC (Viewer cannot create contracts)', async () => {
    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(rolesRes.status).toBe(200);
    const viewerRole = rolesRes.body.data.find((r: any) => r.name === 'Viewer');
    expect(viewerRole).toBeTruthy();

    const viewerEmail = `viewer-${Date.now()}@alpha.test`;
    const createViewer = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({
        email: viewerEmail,
        firstName: 'Victor',
        lastName: 'Viewer',
        password: 'Password123',
        roleIds: [viewerRole.id],
      });
    expect(createViewer.status).toBe(201);

    const loginViewer = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: viewerEmail, password: 'Password123' });
    expect(loginViewer.status).toBe(200);
    viewerToken = loginViewer.body.data.accessToken;

    const forbiddenCreate = await request(app)
      .post('/api/v1/contracts')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ title: 'Unauthorized Contract' });
    expect(forbiddenCreate.status).toBe(403);
  });

  it('TC-06, TC-07, TC-08, TC-09: Counterparty & Contract lifecycle, custom fields, search & isolation', async () => {
    const cpRes = await request(app)
      .post('/api/v1/counterparties')
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({
        name: 'Northstar Logistics LLC',
        type: 'VENDOR',
        contactPerson: 'Sam Taylor',
        email: 'sam@northstar.test',
      });
    expect(cpRes.status).toBe(201);
    orgACounterpartyId = cpRes.body.data.id;

    const [deptsRes, typesRes] = await Promise.all([
      request(app).get('/api/v1/departments').set('Authorization', `Bearer ${orgAAdminToken}`),
      request(app).get('/api/v1/contract-types').set('Authorization', `Bearer ${orgAAdminToken}`),
    ]);
    const deptId = deptsRes.body.data[0].id;
    const typeId = typesRes.body.data[0].id;

    const cfRes = await request(app)
      .post('/api/v1/contract-custom-fields')
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({
        fieldKey: 'cost_center',
        label: 'Cost Center',
        fieldType: 'TEXT',
        isRequired: false,
      });
    expect(cfRes.status).toBe(201);

    const in20Days = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
    const createContract = await request(app)
      .post('/api/v1/contracts')
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({
        title: 'Northstar Global Freight MSA',
        description: 'Enterprise logistics services',
        contractTypeId: typeId,
        departmentId: deptId,
        counterpartyId: orgACounterpartyId,
        status: 'DRAFT',
        priority: 'HIGH',
        contractValue: 120000,
        currency: 'USD',
        expirationDate: in20Days,
        customFields: [{ fieldId: cfRes.body.data.id, valueText: 'CC-4400' }],
      });
    expect(createContract.status).toBe(201);
    orgAContractId = createContract.body.data.id;
    expect(createContract.body.data.customFieldValues[0].valueText).toBe('CC-4400');

    // Invalid jump: DRAFT -> EXPIRED should fail
    const badTransition = await request(app)
      .patch(`/api/v1/contracts/${orgAContractId}/status`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({ status: 'EXPIRED' });
    expect(badTransition.status).toBe(400);

    // Valid transition: DRAFT -> ACTIVE
    const goodTransition = await request(app)
      .patch(`/api/v1/contracts/${orgAContractId}/status`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({ status: 'ACTIVE' });
    expect(goodTransition.status).toBe(200);
    expect(goodTransition.body.data.status).toBe('ACTIVE');

    // TC-04: Org B cannot read Org A's contract
    const crossTenant = await request(app)
      .get(`/api/v1/contracts/${orgAContractId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossTenant.status).toBe(404);

    // Search by counterparty name
    const searchRes = await request(app)
      .get('/api/v1/contracts?q=Northstar&sortBy=contractValue&sortOrder=desc')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.length).toBeGreaterThanOrEqual(1);

    // Counterparty detail shows associated contract
    const cpDetail = await request(app)
      .get(`/api/v1/counterparties/${orgACounterpartyId}`)
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(cpDetail.status).toBe(200);
    expect(cpDetail.body.data.contracts.length).toBe(1);
  });

  it('TC-10 & TC-11: Document signature validation, upload, version replacement, and download', async () => {
    // Spoofed PDF rejected
    const spoofed = await request(app)
      .post(`/api/v1/contracts/${orgAContractId}/documents`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .attach('file', Buffer.from('console.log("evil")'), {
        filename: 'evil.pdf',
        contentType: 'application/pdf',
      });
    expect(spoofed.status).toBe(400);

    const v1Bytes = Buffer.from('%PDF-1.4\nInitial Contract Document v1');
    const uploadRes = await request(app)
      .post(`/api/v1/contracts/${orgAContractId}/documents`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .field('title', 'Executed Master Agreement')
      .field('category', 'MAIN_AGREEMENT')
      .attach('file', v1Bytes, {
        filename: 'msa-v1.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(201);
    orgADocumentId = uploadRes.body.data.id;
    const v1Id = uploadRes.body.data.versions[0].id;

    // Replace with v2
    const v2Bytes = Buffer.from('%PDF-1.4\nSigned Revised Contract Document v2');
    const replaceRes = await request(app)
      .post(`/api/v1/documents/${orgADocumentId}/replace`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .field('changeSummary', 'Added final signature page')
      .attach('file', v2Bytes, {
        filename: 'msa-v2.pdf',
        contentType: 'application/pdf',
      });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.versions.length).toBe(2);
    expect(replaceRes.body.data.versions[0].versionNumber).toBe(2);

    // Download v1 and v2
    const dlV1 = await request(app)
      .get(`/api/v1/documents/${orgADocumentId}/download?versionId=${v1Id}`)
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(dlV1.status).toBe(200);
    expect(dlV1.body.toString()).toBe(v1Bytes.toString());

    const dlLatest = await request(app)
      .get(`/api/v1/documents/${orgADocumentId}/download`)
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(dlLatest.status).toBe(200);
    expect(dlLatest.body.toString()).toBe(v2Bytes.toString());
  });

  it('TC-12, TC-13, TC-14: Reminder job idempotency, dashboard stats, and audit logs', async () => {
    const sweep1 = await request(app)
      .post('/api/v1/notifications/run-expiration-check')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(sweep1.status).toBe(200);
    expect(sweep1.body.data.notificationsCreated).toBe(1);

    // Idempotent second run creates 0 duplicates
    const sweep2 = await request(app)
      .post('/api/v1/notifications/run-expiration-check')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(sweep2.status).toBe(200);
    expect(sweep2.body.data.notificationsCreated).toBe(0);

    const dash = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.kpis.activeContracts).toBe(1);
    expect(dash.body.data.kpis.activeContractValue).toBe(120000);

    const audits = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    expect(audits.status).toBe(200);
    const actions = audits.body.data.map((a: any) => a.action);
    expect(actions).toContain('CONTRACT_CREATED');
    expect(actions).toContain('DOCUMENT_REPLACED');
    expect(actions).toContain('DOCUMENT_DOWNLOADED');
  });

  it('TC-02 & Archive: Forgot/reset password flow, user deactivation, and contract archive', async () => {
    // Archive contract
    const archRes = await request(app)
      .post(`/api/v1/contracts/${orgAContractId}/archive`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({ reason: 'Completed pilot' });
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.status).toBe('ARCHIVED');

    // Password reset flow on a new user
    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${orgAAdminToken}`);
    const empRole = rolesRes.body.data.find((r: any) => r.name === 'Employee / Requester');

    const userEmail = `reset-${Date.now()}@alpha.test`;
    const userRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({
        email: userEmail,
        firstName: 'Rita',
        lastName: 'Reset',
        password: 'OldPassword1',
        roleIds: [empRole.id],
      });
    expect(userRes.status).toBe(201);
    const userId = userRes.body.data.id;

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: userEmail });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data.devResetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: forgotRes.body.data.devResetToken, newPassword: 'NewPassword2' });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: 'NewPassword2' });
    expect(loginNew.status).toBe(200);

    // Deactivate user -> login blocked
    const deactRes = await request(app)
      .patch(`/api/v1/users/${userId}/status`)
      .set('Authorization', `Bearer ${orgAAdminToken}`)
      .send({ isActive: false });
    expect(deactRes.status).toBe(200);

    const loginDeactivated = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: 'NewPassword2' });
    expect(loginDeactivated.status).toBe(403);
  });
});
