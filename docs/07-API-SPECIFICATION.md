# API Endpoint Documentation (v1)

Base URL: `/api/v1`  
Interactive Swagger/OpenAPI Docs: `/api/docs` (and `/api/docs.json`)

## Standard Response Envelope
```json
{
  "success": true,
  "message": "Optional human-readable status",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```
Error Envelope:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": []
  }
}
```

---

## 1. Health
- `GET /api/v1/health` — Public health check (DB connectivity & uptime).

## 2. Authentication & Sessions (`/api/v1/auth`)
- `POST /api/v1/auth/register-organization` — Public: creates Organization, default settings, departments, contract types, RBAC roles, and initial Organization Admin.
- `POST /api/v1/auth/login` — Public: validates credentials, creates session, returns access & refresh tokens + user/org/permissions.
- `POST /api/v1/auth/refresh` — Public: rotates refresh token and issues new access + refresh tokens.
- `POST /api/v1/auth/logout` — Auth: revokes current session.
- `POST /api/v1/auth/logout-all` — Auth: revokes all user sessions.
- `POST /api/v1/auth/forgot-password` — Public: generates reset token & dispatches notification/log.
- `POST /api/v1/auth/reset-password` — Public: verifies token and sets new password.
- `GET /api/v1/auth/me` — Auth: returns current user profile, roles, permissions, and organization.

## 3. Organizations & Settings (`/api/v1/organizations`)
- `GET /api/v1/organizations/current` — `organizations:read`: get current org profile & settings.
- `PATCH /api/v1/organizations/current` — `organizations:update`: update profile (name, legalName, logoUrl, industry, website, taxId, address, timezone, defaultCurrency).
- `PATCH /api/v1/organizations/current/settings` — `organizations:update`: update reminder intervals (`[90,60,30,7]`), contract number prefix, upload size limits, allowed MIME types.

## 4. Departments (`/api/v1/departments`)
- `GET /api/v1/departments` — `departments:read`: list departments with member & contract counts.
- `POST /api/v1/departments` — `departments:manage`: create department.
- `PATCH /api/v1/departments/:id` — `departments:manage`: update department.
- `DELETE /api/v1/departments/:id` — `departments:manage`: soft-deactivate/delete department (guarded if active contracts/users depend on it or deactivated cleanly).

## 5. Roles & Permissions (`/api/v1/roles`)
- `GET /api/v1/roles/permissions` — `roles:read`: list global permission catalog.
- `GET /api/v1/roles` — `roles:read`: list organization roles with assigned permissions and user counts.
- `POST /api/v1/roles` — `roles:manage`: create custom role with permission IDs.
- `PATCH /api/v1/roles/:id` — `roles:manage`: update role metadata & permission matrix.
- `DELETE /api/v1/roles/:id` — `roles:manage`: delete custom non-system role.

## 6. Users (`/api/v1/users`)
- `GET /api/v1/users` — `users:read`: paginated user listing with search, department, role, status filters.
- `POST /api/v1/users` — `users:manage`: create/invite user with roles & department.
- `GET /api/v1/users/:id` — `users:read`: get user profile & roles.
- `PATCH /api/v1/users/:id` — `users:manage`: update user profile, department, roles.
- `PATCH /api/v1/users/:id/status` — `users:manage`: activate or deactivate user (revokes active sessions on deactivation).
- `GET /api/v1/users/:id/activity` — `users:read`: user's recent audit activity history.
- `PATCH /api/v1/users/me/profile` — Auth: update own profile (firstName, lastName, jobTitle, phone).
- `PATCH /api/v1/users/me/password` — Auth: change own password.

## 7. Counterparties (`/api/v1/counterparties`)
- `GET /api/v1/counterparties` — `counterparties:read`: paginated list with search, type, status filters.
- `POST /api/v1/counterparties` — `counterparties:create`: register counterparty.
- `GET /api/v1/counterparties/:id` — `counterparties:read`: counterparty details + associated contracts & summary metrics.
- `PATCH /api/v1/counterparties/:id` — `counterparties:update`: update counterparty.
- `DELETE /api/v1/counterparties/:id` — `counterparties:delete`: soft-delete counterparty (blocked if active non-archived contracts exist, or soft-deactivated).

## 8. Contract Types & Custom Metadata Fields (`/api/v1/contract-types`, `/api/v1/contract-custom-fields`)
- `GET /api/v1/contract-types` — `contracts:read`: list contract types.
- `POST /api/v1/contract-types` — `contracts:configure`: create custom contract type.
- `PATCH /api/v1/contract-types/:id` — `contracts:configure`: update contract type.
- `GET /api/v1/contract-custom-fields` — `contracts:read`: list org custom metadata field definitions.
- `POST /api/v1/contract-custom-fields` — `contracts:configure`: add custom metadata field definition.
- `PATCH /api/v1/contract-custom-fields/:id` — `contracts:configure`: update custom field definition.

## 9. Contract Repository (`/api/v1/contracts`)
- `GET /api/v1/contracts` — `contracts:read`: search (`q`), filter (`departmentId`, `contractTypeId`, `status`, `ownerId`, `counterpartyId`, `priority`, `confidentiality`, `effectiveFrom/To`, `expirationFrom/To`), sort (`createdAt`, `contractValue`, `expirationDate`, `title`), pagination.
- `POST /api/v1/contracts` — `contracts:create`: create contract record + custom field values (auto-generates unique contract number if omitted) + triggers creation notification & audit log.
- `GET /api/v1/contracts/:id` — `contracts:read`: full contract details, counterparty, owner, department, custom fields, documents, and recent activity timeline.
- `PATCH /api/v1/contracts/:id` — `contracts:update`: update metadata, custom fields, owner (triggers assignment notification if owner changed).
- `PATCH /api/v1/contracts/:id/status` — `contracts:update` (or `contracts:approve` for APPROVED): validated extensible status transition + status change notification + audit log.
- `POST /api/v1/contracts/:id/archive` — `contracts:archive`: archive contract (`ARCHIVED` status + audit log).
- `DELETE /api/v1/contracts/:id` — `contracts:delete`: soft-delete contract (`deletedAt` + audit log).
- `GET /api/v1/contracts/:id/activity` — `contracts:read`: full audit timeline for this contract.

## 10. Contract Documents & Versioning (`/api/v1/documents`, `/api/v1/contracts/:contractId/documents`)
- `GET /api/v1/contracts/:contractId/documents` — `documents:read`: list documents with version history.
- `POST /api/v1/contracts/:contractId/documents` — `documents:upload`: multipart file upload (PDF/DOCX/DOC), category, description; stores via `StorageProvider` and creates document + v1 `contract_versions`.
- `POST /api/v1/documents/:documentId/replace` — `documents:upload`: upload replacement file; increments `versionNumber`, retains prior `contract_versions` immutably, updates `currentVersionId`.
- `GET /api/v1/documents/:documentId/versions` — `documents:read`: get all versions of a document.
- `GET /api/v1/documents/:documentId/download` — `documents:download`: stream current (or `?versionId=`) file securely with `Content-Disposition` & audit log.
- `DELETE /api/v1/documents/:documentId` — `documents:delete`: soft-delete document record.

## 11. Dashboard (`/api/v1/dashboard`)
- `GET /api/v1/dashboard/overview` — `dashboard:read`: database-driven KPI counts, total value, upcoming expirations (30/60/90d), breakdowns by department/category/status, recent contracts, recent activities.

## 12. Notifications (`/api/v1/notifications`)
- `GET /api/v1/notifications` — Auth: paginated notifications for current user + unread count.
- `PATCH /api/v1/notifications/:id/read` — Auth: mark notification read.
- `PATCH /api/v1/notifications/read-all` — Auth: mark all notifications read.
- `GET /api/v1/notifications/preferences` — Auth: get user preferences.
- `PATCH /api/v1/notifications/preferences` — Auth: update user preferences.
- `POST /api/v1/notifications/run-expiration-check` — `organizations:update`: manually trigger reminder job check (in addition to scheduled background runner).

## 13. Audit Logs (`/api/v1/audit-logs`)
- `GET /api/v1/audit-logs` — `audit:read`: paginated, filterable (`action`, `entityType`, `actorId`, `from`, `to`) immutable audit log listing.
