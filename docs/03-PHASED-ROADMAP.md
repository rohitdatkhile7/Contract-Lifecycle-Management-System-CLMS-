# Overall Phased Development Roadmap (Phases 1–7)

> **Implementation Scope**: Only **Phase 1** is implemented in the current release. Phases 2–7 are architecturally accounted for in the database design, modular service boundaries, and UI navigation structure.

---

## Phase 1: Core Foundation and Contract Repository *(Current Implementation)*
**Goal**: Establish enterprise multi-tenant foundation, security, centralized repository, document storage, counterparty directory, dashboard, reminders, and immutable auditing.
- **Modules**:
  - Organization registration, profile, settings, and department management.
  - JWT auth (access + refresh rotation), session management, password reset, configurable RBAC.
  - User management, role/department assignment, profile settings.
  - Centralized Contract Repository (CRUD, reference numbers, custom metadata fields, status lifecycle, archive).
  - Counterparty Directory (1:N relationship with contracts).
  - Object Storage abstraction (Local FS / S3-compatible) + Document Upload, Download, Categorization & Versioning.
  - Real-time DB-driven Executive Dashboard.
  - Server-side Search, Multi-filter, Sorting, Pagination.
  - Background Expiration Reminder Job (90/60/30/7 days) & In-App Notification Center.
  - Append-only Audit Logs & Activity Timeline.

---

## Phase 2: Contract Creation, Templates, Clause Library & Workflow Foundation
**Goal**: Shift from post-hoc repository upload to structured self-service intake and standardized authoring.
- **Capabilities**:
  - Contract Request Intake Portal (`contract_requests`) with dynamic department intake forms.
  - Versioned Contract Templates (`contract_templates`) with variable substitution (`{{counterparty.name}}`, `{{contract.value}}`).
  - Centralized Clause Library (`contract_clauses`) with standard, fallback, and restricted clause variants.
  - Rich-text / DOCX generation pipeline producing draft documents directly into `contract_versions`.
  - Configurable Workflow Builder (`approval_workflows`, `workflow_steps`) triggered by contract type, department, and value thresholds.

---

## Phase 3: Review, Negotiation, Collaboration & Approval Engine
**Goal**: Enable cross-functional collaboration and external counterparty negotiation within the platform.
- **Capabilities**:
  - Stateful Approval Engine (`approval_instances`, `approval_actions`) with sequential, parallel, and conditional routing.
  - Internal & External Threaded Comments (`contract_comments`) anchored to clauses or document sections.
  - Redlining & Negotiation Version Tracking (`negotiation_versions`) with side-by-side diff comparison.
  - Secure Guest Counterparty Collaboration Links (scoped token access without full tenant account).
  - Escalation & SLA timers for stalled reviews.

---

## Phase 4: Digital Signatures, Execution & Document Finalization
**Goal**: Complete the pre-execution lifecycle with legally binding digital signatures and automated execution.
- **Capabilities**:
  - Signature Orchestration (`signatures`) supporting native PKI/audit-trail signing plus DocuSign and Adobe Sign adapters.
  - Multi-signer ordering, signing fields placement, and completion webhooks.
  - Automated certificate of completion generation, SHA-256 document sealing, and status transition to `ACTIVE`.
  - Counter-signature verification and immutable executed repository locking.

---

## Phase 5: Post-Signature Management, Obligations, Renewals & Compliance
**Goal**: Prevent value leakage and missed commitments after contract execution.
- **Capabilities**:
  - Obligation & Deliverable Tracking (`contract_obligations`, `contract_milestones`) assigned to internal/external owners.
  - Automated Renewal Management (`contract_renewals`): notice-period tracking, auto-renewal opt-out alerts, renewal approval triggers.
  - Contract Amendments & Addenda (`contract_amendments`) linked to parent contracts with cumulative value recalculation.
  - Compliance checklists, retention policies, and legal hold flags.

---

## Phase 6: Enterprise Analytics, Configurable Automation & Integrations
**Goal**: Connect CLMS into the enterprise software ecosystem and deliver executive intelligence.
- **Capabilities**:
  - Custom Report Builder & Scheduled CSV/PDF Executive Exports.
  - Cycle-time analytics (request-to-signature bottlenecks, approval SLA compliance, department turnaround).
  - No-code Automation Rules Engine (event → condition → action webhooks/emails/Slack/Teams).
  - Native Integrations (`integration_configs`): Salesforce/HubSpot CRM, SAP/NetSuite ERP, Slack/MS Teams, SSO/SAML 2.0 & SCIM provisioning.
  - Field-level & record-level granular access control rules (ABAC extensions on top of RBAC).

---

## Phase 7: AI-Powered Contract Intelligence, Risk Analysis & NLP Search
**Goal**: Augment legal and procurement teams with automated extraction, risk scoring, and semantic discovery.
- **Capabilities**:
  - OCR & AI Document Ingestion (`ai_extraction_results`) extracting parties, dates, values, governing law, and renewal terms from legacy PDFs.
  - Clause Deviation & Risk Scoring against corporate playbooks.
  - Natural Language & Semantic Vector Search (`pgvector`) across full document text ("Show all active vendor MSAs with uncapped liability expiring in Q3").
  - Automated obligation extraction and AI redline suggestions during negotiation.
