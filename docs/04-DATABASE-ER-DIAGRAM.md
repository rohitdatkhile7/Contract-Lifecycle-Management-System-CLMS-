# Database Entity-Relationship (ER) Diagram

## 1. Phase 1 Implemented Schema ER Diagram

```mermaid
erDiagram
    organizations ||--o{ organization_settings : "has"
    organizations ||--o{ departments : "contains"
    organizations ||--o{ users : "employs"
    organizations ||--o{ roles : "defines"
    organizations ||--o{ counterparties : "manages"
    organizations ||--o{ contract_types : "configures"
    organizations ||--o{ contracts : "owns"
    organizations ||--o{ contract_custom_fields : "defines"
    organizations ||--o{ notifications : "scopes"
    organizations ||--o{ audit_logs : "records"

    departments ||--o{ users : "assigns"
    departments ||--o{ contracts : "categorizes"

    users ||--o{ user_roles : "has"
    roles ||--o{ user_roles : "assigned_to"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "mapped_in"

    users ||--o{ user_sessions : "authenticates"
    users ||--o{ password_reset_tokens : "requests"
    users ||--o{ contracts : "owns_or_creates"
    users ||--o{ contract_documents : "uploads"
    users ||--o{ contract_versions : "creates"
    users ||--o{ notifications : "receives"
    users ||--o| notification_preferences : "configures"
    users ||--o{ audit_logs : "performs"

    counterparties ||--o{ contracts : "party_to"
    contract_types ||--o{ contracts : "classifies"

    contracts ||--o{ contract_documents : "attaches"
    contract_documents ||--o{ contract_versions : "tracks_versions"
    contracts ||--o{ contract_custom_field_values : "stores"
    contract_custom_fields ||--o{ contract_custom_field_values : "defines"
    contracts ||--o{ notifications : "triggers"
```

---

## 2. Anticipated Future Entities (Phases 2–7 Architectural Readiness)

```mermaid
erDiagram
    organizations ||--o{ contract_requests : "receives"
    organizations ||--o{ contract_templates : "maintains"
    organizations ||--o{ contract_clauses : "maintains"
    organizations ||--o{ approval_workflows : "configures"
    organizations ||--o{ integration_configs : "connects"

    contract_requests ||--o| contracts : "converts_to"
    contract_templates ||--o{ contracts : "generates"
    approval_workflows ||--o{ workflow_steps : "contains"
    contracts ||--o{ approval_instances : "routed_through"
    approval_instances ||--o{ approval_actions : "logs"

    contracts ||--o{ contract_comments : "discusses"
    contracts ||--o{ negotiation_versions : "negotiates"
    contracts ||--o{ signatures : "executes"
    contracts ||--o{ contract_obligations : "tracks"
    contracts ||--o{ contract_milestones : "schedules"
    contracts ||--o{ contract_renewals : "renews"
    contracts ||--o{ contract_amendments : "amends"
    contracts ||--o{ ai_extraction_results : "analyzes"
```

---

## 3. Core Integrity & Isolation Rules
1. **Tenant Isolation**: Every domain table includes `organization_id` indexed as the leading column in composite indexes (`(organization_id, status)`, `(organization_id, expiration_date)`, `(organization_id, created_at)`).
2. **Uniqueness**:
   - `organizations.slug` is globally unique.
   - `users(organization_id, email)` is unique (enabling future cross-org login or clean tenant scoping).
   - `contracts(organization_id, contract_number)` is unique.
   - `contract_types(organization_id, code)` is unique.
   - `roles(organization_id, name)` is unique.
   - `permissions.code` is globally unique (`module:action`).
3. **Soft Delete & Archival**:
   - `contracts` supports both `status = ARCHIVED` and `deleted_at` soft-delete timestamp.
   - `counterparties`, `departments`, `contract_types` use `deleted_at` or `is_active` flags so historical contracts retain valid foreign key references.
   - `audit_logs` has **no** `deleted_at` and no update/delete endpoints (immutable append-only log).
4. **No Binary Storage in SQL**:
   - `contract_versions` stores `storage_provider`, `storage_key`, `file_name`, `mime_type`, `file_size`, and `checksum_sha256` pointing to object storage.
