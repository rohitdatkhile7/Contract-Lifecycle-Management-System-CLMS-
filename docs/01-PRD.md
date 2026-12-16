# Product Requirement Document (PRD): Enterprise Contract Lifecycle Management System (CLMS)

## 1. Executive Summary
The Enterprise Contract Lifecycle Management System (CLMS) is a multi-tenant, modular, secure, and extensible SaaS platform designed to manage the end-to-end commercial and legal contract lifecycle—from initial contract intake and authoring through negotiation, digital execution, centralized storage, obligation tracking, renewals, analytics, and AI-assisted contract intelligence.

Inspired by enterprise leaders (Ironclad, Icertis, DocuSign CLM, Juro, Agiloft), this platform balances strict legal governance, auditability, and security with an intuitive, consumer-grade user experience for business teams across Legal, Procurement, Finance, Sales, HR, Administration, Compliance, and Executive Management.

---

## 2. Product Vision & End-to-End Lifecycle
The platform is architected to support the complete 11-stage contract lifecycle:

1. **Contract Request** *(Phase 2)* — Structured self-service intake forms from business users.
2. **Creation** *(Phase 1 manual / Phase 2 templated)* — Metadata initialization, reference numbering, and party association.
3. **Drafting** *(Phase 2)* — Dynamic clause assembly, template rendering, and rich-text/DOCX authoring.
4. **Internal Review** *(Phase 3)* — Parallel/sequential departmental review (Legal, Finance, Security, Procurement).
5. **Approval** *(Phase 3)* — Conditional rule-based approval routing (value thresholds, contract type, risk tier).
6. **Negotiation** *(Phase 3)* — Redlining, version comparisons, internal vs. external commenting, counterparty portal.
7. **Signing** *(Phase 4)* — Native/integrated e-signature orchestration (DocuSign/Adobe Sign/Native PKI).
8. **Execution** *(Phase 4)* — Final executed PDF locking, cryptographic hash sealing, effective date activation.
9. **Repository** *(Phase 1)* — Centralized, searchable, access-controlled single source of truth.
10. **Obligation Tracking** *(Phase 5)* — Deliverables, SLAs, payment milestones, compliance deliverables.
11. **Renewal / Amendment / Termination** *(Phase 5)* — Auto-renewal alerts, amendments, addenda, termination workflows.

---

## 3. Target Personas & Business Departments

### 3.1 Supported Business Departments
- **Legal**: Contract governance, clause compliance, risk review, template ownership.
- **Procurement**: Vendor agreements, MSAs, SLAs, SOWs, purchase agreements, supplier onboarding.
- **Finance**: Contract value validation, payment terms, budget approvals, revenue/spend exposure.
- **Sales**: Customer MSAs, NDAs, licensing & partnership agreements, deal velocity.
- **Human Resources**: Employment agreements, consulting agreements, confidentiality/IP addenda.
- **Administration**: Lease agreements, facility vendor contracts, corporate admin agreements.
- **Compliance**: Regulatory clauses, audit readiness, confidentiality classifications, retention policies.
- **Management**: Executive visibility, contract portfolio value, risk posture, approval escalations.

### 3.2 Initial Roles (Configurable RBAC)
| Role | Primary Responsibilities |
| :--- | :--- |
| **Super Admin** | Platform-wide administration, cross-organization oversight (SaaS operator). |
| **Organization Admin** | Organization profile, settings, departments, users, role & permission configuration. |
| **Legal Manager** | Full contract oversight, legal team management, template/workflow governance, archive/delete. |
| **Legal Executive** | Draft, review, upload, update contracts and manage counterparty records. |
| **Contract Manager** | End-to-end contract repository management, counterparty lifecycle, status management. |
| **Department Manager** | View/manage contracts within assigned department; review departmental submissions. |
| **Finance Manager** | Financial oversight, value/currency review, contract financial reporting. |
| **Employee / Requester** | Create draft contracts/requests, view authorized or owned contracts. |
| **Viewer** | Read-only access to permitted contracts, counterparties, and dashboards. |

---

## 4. Contract Taxonomy
Supported default contract categories/types (extensible per organization):
- Non-Disclosure Agreement (`NDA`)
- Master Service Agreement (`MSA`)
- Service Level Agreement (`SLA`)
- Statement of Work (`SOW`)
- Vendor Agreement (`VENDOR`)
- Supplier Agreement (`SUPPLIER`)
- Employment Agreement (`EMPLOYMENT`)
- Purchase Agreement (`PURCHASE`)
- Partnership Agreement (`PARTNERSHIP`)
- Lease Agreement (`LEASE`)
- Licensing Agreement (`LICENSING`)
- Consulting Agreement (`CONSULTING`)
- Custom Contract Types (`CUSTOM`)

---

## 5. Phase 1 Functional Scope & Acceptance Criteria

### 5.1 Organization & Multi-Tenant Foundation (Module A)
- Organization registration, profile management (company name, legal name, logo URL/upload, industry, website, tax ID, address, timezone, default currency).
- Organization settings (JSON/typed settings for reminder intervals, reference number prefix, security policies, allowed MIME types).
- Department CRUD within organization scope.
- Strict `organization_id` tenant isolation enforced at middleware, service, and repository layers.

### 5.2 Authentication, Sessions & Configurable RBAC (Module B)
- Secure registration (new organization + initial Organization Admin) and login.
- `bcrypt` password hashing (cost factor 12).
- Short-lived JWT Access Token (15m) + rotating opaque/JWT Refresh Token (7d) stored hashed in `user_sessions`.
- Logout (session revocation) and "Logout all sessions".
- Forgot password / Reset password token flow (time-limited hashed reset tokens; dev/audit email dispatch abstraction).
- Configurable Permission Catalog (`module:action`, e.g., `contracts:create`, `contracts:read`, `contracts:update`, `contracts:delete`, `contracts:archive`, `documents:upload`, `documents:download`, `users:manage`, `roles:manage`, `audit:read`).
- Role-permission mapping editable by Organization Admin; users assigned one or more roles.

### 5.3 User & Department Management (Module C)
- User directory with search, department filter, role filter, active/inactive filter.
- Create/invite user with department and role assignment.
- Edit user profile, activate/deactivate accounts (prevents deactivated user login and invalidates sessions).
- Personal account profile & password change settings.
- User activity history scoped to actor actions.

### 5.4 Contract Repository Core (Module D)
- Create contract records with unique auto-generated or validated `contract_number` (e.g., `ORG-2026-0001`).
- Fields: title, contract number, category/type, description, internal owner, counterparty, contract value, currency (ISO 4217), effective date, expiration date, signing date, department, priority (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), confidentiality classification (`PUBLIC`, `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED`), status (`DRAFT`, `PENDING_REVIEW`, `UNDER_REVIEW`, `APPROVED`, `ACTIVE`, `EXPIRED`, `TERMINATED`, `ARCHIVED`).
- Custom metadata fields: org-defined `contract_custom_fields` (text, number, date, boolean, select) and `contract_custom_field_values`.
- Extensible status transition matrix validating allowed transitions and recording audit history.
- Soft-delete / Archive functionality preserving historical records.

### 5.5 Counterparty Management (Module E)
- Centralized directory for vendors, clients, and partners.
- Fields: organization/legal name, counterparty type (`VENDOR`, `CLIENT`, `PARTNER`, `OTHER`), primary contact name, email, phone, billing/physical address, tax ID/registration number, website, status (`ACTIVE`, `INACTIVE`, `BLOCKED`), notes.
- 1-to-Many relationship: one counterparty associated with many contracts.
- Counterparty detail view displaying associated contracts and relationship history.

### 5.6 Contract Document & Version Management (Module F)
- Object storage abstraction (`StorageProvider` interface) supporting Local Filesystem (dev) and AWS S3 / MinIO (prod) — **zero binaries stored in PostgreSQL**.
- Allowed document formats: PDF (`.pdf`), Word (`.docx`, `.doc`), with magic-byte/MIME and size validation (configurable up to 25MB).
- Document categorization (`MAIN_AGREEMENT`, `AMENDMENT`, `ADDENDUM`, `ANNEX`, `NDA`, `SUPPORTING`, `OTHER`).
- Document version history (`contract_versions` + `contract_documents`): replacing a document increments version number, marks previous version non-current, and preserves immutable version records and storage keys.
- Access-controlled authenticated downloads verifying organization isolation and `documents:download` permission.

### 5.7 Enterprise Dashboard & Analytics (Module G)
- 100% database-driven aggregations:
  - Total contracts, Active, Draft, Under Review, Expired, Upcoming Expirations (next 30/60/90 days).
  - Total contract value (active & overall portfolio).
  - Breakdown by Department, Contract Category, and Contract Status.
  - Recent activities feed & recently created contracts list.

### 5.8 Discovery: Search, Filtering, Sorting & Pagination (Module H)
- Search across contract title, contract reference number, description, and counterparty name.
- Multi-criteria filtering: department, contract type/category, status, owner, effective date range, expiration date range, priority, confidentiality.
- Server-side sorting (`createdAt`, `contractValue`, `expirationDate`, `title`, `updatedAt`) and pagination (`page`, `limit`, `total`, `totalPages`).
- Search abstraction structured for future PostgreSQL `tsvector` full-text document indexing (Phase 2/7).

### 5.9 Notifications & Scheduled Reminders (Module I)
- In-app notifications for: contract creation, status change, owner assignment, and upcoming expiration reminders.
- Configurable reminder intervals per organization (`[90, 60, 30, 7]` days before expiration) and per-user `notification_preferences`.
- Background job scheduler running periodic expiration checks with idempotency keys (preventing duplicate reminders for the same contract + interval).
- Mark single / mark all as read, unread count badge, notification history.

### 5.10 Immutable Audit Logs & Activity Tracking (Module J)
- Append-only `audit_logs` capturing: user login/logout, password reset, contract CRUD, status transitions, document uploads/replacements/downloads, user/role/department changes, and archive actions.
- Records actor ID, organization ID, action type, entity type, entity ID, timestamp, previous/new metadata diff, IP address, and user agent.
- API and database layer prohibit update/delete operations on `audit_logs`.

---

## 6. Non-Functional Requirements
- **Security**: Tenant isolation on every query, RBAC permission guards, Helmet security headers, strict CORS, rate limiting on auth & upload endpoints, parameterized queries via Prisma ORM.
- **Reliability**: ACID database transactions for multi-table operations (e.g., contract creation + document upload + audit log; document replacement + versioning).
- **Observability**: Structured JSON logging (Winston/Pino), request correlation IDs, `/api/v1/health` readiness endpoint, Swagger/OpenAPI documentation (`/api/docs`).
- **Scalability**: Stateless JWT API layer, externalized object storage, background worker decoupling, indexed relational schema.
