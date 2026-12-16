# Database Schema & Migrations Guide

## 1. Design Principles
- **Engine**: PostgreSQL 16 (production / Docker) & PGlite PostgreSQL wire-compatible engine (local dev/test fallback when PostgreSQL/Docker is not installed).
- **ORM**: Prisma ORM v6 (`prisma/schema.prisma`) with generated SQL migrations in `backend/prisma/migrations/`.
- **Primary Keys**: UUID v4 (`@default(uuid())`) for non-enumerable identifiers across multi-tenant boundaries.
- **Monetary Precision**: `Decimal(18, 2)` for `contract_value` paired with ISO-4217 `currency` (`VARCHAR(3)`, default `USD`).
- **Timestamps**: `created_at` and `updated_at` in UTC (`TIMESTAMPTZ`).

---

## 2. Phase 1 Entities Summary

| Table | Purpose | Key Constraints & Indexes |
| :--- | :--- | :--- |
| `organizations` | Multi-tenant root entity | Unique `slug` |
| `organization_settings` | Typed & JSON org configs (reminders `[90,60,30,7]`, number prefix, upload limits) | Unique `organization_id` (1:1) |
| `departments` | Business units (Legal, Procurement, Finance, Sales, HR, Admin, Compliance, Management) | Unique `(organization_id, code)` |
| `users` | Tenant user accounts | Unique `(organization_id, email)`, FK `department_id` |
| `roles` | Configurable roles per organization | Unique `(organization_id, name)` |
| `permissions` | Global permission catalog (`module:action`) | Unique `code` |
| `role_permissions` | Many-to-many Role ↔ Permission | Composite PK `(role_id, permission_id)` |
| `user_roles` | Many-to-many User ↔ Role | Composite PK `(user_id, role_id)` |
| `user_sessions` | Active refresh token sessions | Index `(user_id, revoked_at)`, `token_hash` |
| `password_reset_tokens` | Short-lived reset tokens (hashed) | Index `(user_id)`, `token_hash` |
| `counterparties` | Vendors, clients, partners | Index `(organization_id, name)`, `(organization_id, status)` |
| `contract_types` | Contract categories (NDA, MSA, SLA, SOW, etc. + custom) | Unique `(organization_id, code)` |
| `contracts` | Core contract repository records | Unique `(organization_id, contract_number)`, Indexes on `(organization_id, status)`, `(organization_id, expiration_date)`, `(organization_id, department_id)` |
| `contract_custom_fields` | Org-defined metadata schema | Unique `(organization_id, field_key)` |
| `contract_custom_field_values` | Per-contract custom field values | Unique `(contract_id, field_id)` |
| `contract_documents` | Logical document attachments on contracts | Index `(organization_id, contract_id)` |
| `contract_versions` | Immutable document version metadata & object storage keys | Unique `(document_id, version_number)` |
| `notifications` | In-app notifications & expiration alerts | Index `(organization_id, user_id, is_read)`, Unique optional `dedupe_key` |
| `notification_preferences` | Per-user alert preferences | Unique `user_id` |
| `audit_logs` | Immutable enterprise audit trail | Indexes `(organization_id, created_at)`, `(organization_id, entity_type, entity_id)` |

---

## 3. Future Entities (Phases 2–7)
The full schema documentation anticipates without implementing in Phase 1:
- **Phase 2**: `contract_requests`, `contract_templates`, `contract_clauses`, `approval_workflows`, `workflow_steps`
- **Phase 3**: `approval_instances`, `approval_actions`, `contract_comments`, `negotiation_versions`
- **Phase 4**: `signatures`
- **Phase 5**: `contract_obligations`, `contract_milestones`, `contract_renewals`, `contract_amendments`
- **Phase 6**: `integration_configs`
- **Phase 7**: `ai_extraction_results`

These connect cleanly to `organizations(id)` and `contracts(id)` via foreign keys without breaking any Phase 1 tables.

---

## 4. Migration Workflow
1. Schema source of truth: `backend/prisma/schema.prisma`.
2. Initial SQL migration generated via `npx prisma migrate diff` / `npx prisma migrate dev --name init_phase1` into `backend/prisma/migrations/0001_init_phase1/migration.sql`.
3. Seed script `backend/prisma/seed.ts` populates:
   - Global `permissions` catalog
   - Demo Organization (`Acme Enterprise Corp`) + `organization_settings`
   - 8 Business Departments
   - 13 Contract Categories (`NDA` .. `CUSTOM`)
   - 9 RBAC Roles with configured permissions
   - Sample users across roles (Admin, Legal Manager, Contract Manager, Finance Manager, Viewer)
   - Sample counterparties, contracts across statuses/expirations, custom fields, and audit logs.
