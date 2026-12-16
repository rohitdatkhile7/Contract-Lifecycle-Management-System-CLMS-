# Testing Strategy & Test Cases

## 1. Testing Pyramid
1. **Unit Tests (Vitest)**:
   - Contract status transition graph validation (`DRAFT → PENDING_REVIEW → UNDER_REVIEW → APPROVED → ACTIVE → EXPIRED/TERMINATED/ARCHIVED`).
   - JWT signing/verification, bcrypt hashing, SHA-256 token hashing.
   - File magic-byte & MIME validation (`PDF`, `DOCX`, `DOC`, rejecting spoofed executables/HTML).
   - Storage provider key generation & local storage read/write/delete.
2. **API Integration Tests (Vitest + Supertest against real PostgreSQL/PGlite)**:
   - Organization registration & multi-tenant data isolation (Org A cannot read/modify Org B's contracts, counterparties, documents, or users).
   - Authentication flow: login, access token usage, refresh token rotation, token reuse revocation, logout, deactivated user rejection, password reset flow.
   - RBAC enforcement: `Viewer` blocked from `POST /contracts` (`403`), `Employee` blocked from `DELETE /contracts/:id` (`403`), `Legal Manager` permitted; custom role permission updates take effect immediately.
   - Contract lifecycle: create with auto-generated number + custom fields, search/filter/sort/paginate, status transition, archive, audit log verification.
   - Document versioning: upload PDF v1, replace with PDF v2, verify v1 remains preserved in `contract_versions` and both versions download with matching bytes.
   - Background reminder job: create contract expiring in 25 days, run expiration check, verify 30-day reminder notification generated once (idempotent on second run).
   - Audit log immutability: verify audit records created for login, contract CRUD, document upload/download, and role updates.
3. **Frontend Verification**:
   - TypeScript strict compilation (`tsc --noEmit`).
   - Vite production bundle build (`vite build`).
   - Live end-to-end verification in browser/API against running backend + PostgreSQL database.

---

## 2. Core Test Matrix (Phase 1)

| ID | Category | Test Case | Expected Result |
| :--- | :--- | :--- | :--- |
| TC-01 | Auth | Register new organization + admin user | Returns 201, seeds default roles/departments/types, issues tokens |
| TC-02 | Auth | Login with invalid password / deactivated user | Returns 401 / 403; login failure audited |
| TC-03 | Auth | Refresh token rotation & replay detection | Old refresh token invalidated after rotation; replay rejected |
| TC-04 | Tenant Isolation | Org B user requests Org A contract ID | Returns 404 (not leaked across tenants) |
| TC-05 | RBAC | Viewer attempts `POST /api/v1/contracts` | Returns 403 Forbidden (`MISSING_PERMISSION`) |
| TC-06 | Contracts | Create contract with custom metadata & unique number | Persists contract + custom field values + audit log |
| TC-07 | Contracts | Invalid status transition (`DRAFT → EXPIRED`) | Rejected with 400 `INVALID_STATUS_TRANSITION` |
| TC-08 | Contracts | Server-side search, department/status filter, value sort, pagination | Accurate filtered slice and `meta.total` |
| TC-09 | Counterparties | Register counterparty & link multiple contracts | `GET /counterparties/:id` lists all associated contracts |
| TC-10 | Documents | Upload spoofed `.pdf` containing plain JS/EXE bytes | Rejected with 400 `INVALID_FILE_SIGNATURE` |
| TC-11 | Documents | Upload valid PDF v1, replace with v2, download v1 & v2 | Both versions preserved; downloaded bytes match originals |
| TC-12 | Reminders | Run expiration check for contract expiring in 7 days | Notification created once; second run creates 0 duplicates |
| TC-13 | Dashboard | Fetch `/api/v1/dashboard/overview` | Counts & total values match seeded/created database records |
| TC-14 | Audit Logs | Query `/api/v1/audit-logs` after mutations | Chronological immutable trail with actor, entity, metadata |
