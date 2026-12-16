# System Architecture Document: Enterprise CLMS

## 1. Architectural Decisions & Justification

Because the workspace (`d:\Contract Management`) initialized empty with Node.js v24.11.0 and npm 11.6.1 available (and without pre-existing backend/frontend frameworks or local Docker/PostgreSQL binaries installed), the following architecture was selected to satisfy every enterprise stack requirement without unnecessary complexity:

### 1.1 Technology Stack Decisions
| Layer | Technology | Justification |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Redux Toolkit, React Router v7, React Hook Form, Zod, Axios | Matches all explicit stack requirements. Vite provides fast HMR and optimized production builds; Redux Toolkit manages auth, org context, notifications, and UI state cleanly; React Hook Form + Zod gives declarative schema validation matching backend DTOs. |
| **Backend** | Node.js (TypeScript), **Express.js 5**, Prisma ORM v6, Zod, Multer, Swagger (`swagger-jsdoc` + `swagger-ui-express`), Winston | Express.js with a strict layered modular architecture (`routes → controllers → services → repositories`) provides transparent control over middleware, streaming file downloads, multipart uploads, and Zod schema validation without decorator/DI friction on Node 24. |
| **Database** | **PostgreSQL** via **Prisma ORM v6** | Normalized relational schema with UUID primary keys, composite indexes, foreign keys, enums, JSONB for extensible metadata, and ACID transactions. For local development/testing in environments without Docker/PostgreSQL installed, an embedded PostgreSQL wire-protocol runner (`@electric-sql/pglite` + `@electric-sql/pglite-socket`) provides a real PostgreSQL engine over TCP; production/Docker uses standard PostgreSQL 16 (`docker-compose.yml`). |
| **Object Storage** | `StorageProvider` Abstraction (`LocalDiskStorageProvider` & `S3StorageProvider` via AWS SDK v3) | Guarantees document binaries are never stored in relational tables. Local disk provider runs out-of-the-box in dev; switching `STORAGE_DRIVER=s3` targets AWS S3 or MinIO with zero code changes. |
| **Background Jobs** | Modular Job Runner (`node-cron` / interval scheduler) | Executes periodic expiration reminder checks (`90/60/30/7` days) and session cleanup in Phase 1; abstracted so Phase 2–7 can swap in BullMQ + Redis for distributed queues. |

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React + TypeScript + Redux Toolkit)"]
        UI[Enterprise UI Modules]
        Store[Redux Store: Auth / Org / Notifications]
        API[Axios Client + JWT Refresh Interceptor]
        UI --> Store
        UI --> API
    end

    subgraph Edge["API Gateway / Express 5 Edge Layer"]
        Helmet[Helmet + CORS + Rate Limiter]
        AuthMW[JWT Auth & Session Middleware]
        TenantMW[Organization Isolation Middleware]
        RBACMW[Configurable RBAC Guard]
        UploadMW[Multer Memory/Stream + MIME Validator]
    end

    subgraph Core["Modular Backend Services (Domain-Driven Layers)"]
        AuthSvc[Auth & Session Service]
        OrgSvc[Organization & Department Service]
        UserSvc[User & RBAC Service]
        ContractSvc[Contract Repository & Status Service]
        CounterpartySvc[Counterparty Service]
        DocSvc[Document & Version Service]
        DashSvc[Dashboard Analytics Service]
        NotifSvc[Notification & Reminder Service]
        AuditSvc[Immutable Audit Log Service]
    end

    subgraph Infra["Infrastructure & Persistence"]
        Prisma[(PostgreSQL / Prisma ORM)]
        Storage[Object Storage Abstraction: S3 / MinIO / Local FS]
        Jobs[Background Job Scheduler]
        Logs[Structured Logger + OpenAPI/Swagger]
    end

    API --> Helmet --> AuthMW --> TenantMW --> RBACMW
    RBACMW --> Core
    UploadMW --> DocSvc
    Core --> Prisma
    DocSvc --> Storage
    Jobs --> NotifSvc
    Core --> AuditSvc
    Core --> Logs
```

---

## 3. Multi-Tenant & Security Architecture

### 3.1 Organization-Level Data Isolation
- Every tenant-owned entity (`departments`, `users`, `roles`, `counterparties`, `contracts`, `contract_types`, `contract_documents`, `contract_custom_fields`, `notifications`, `audit_logs`, `organization_settings`) carries a non-null `organization_id` foreign key.
- Authenticated requests resolve `req.auth.organizationId` from the verified JWT and active session, optionally validating an `X-Organization-Id` header for future multi-org users (Super Admin or cross-org consultants).
- All repository methods require `organizationId` as an explicit first parameter, preventing accidental cross-tenant queries.

### 3.2 Authentication & Token Lifecycle
1. **Login**: Verifies email + bcrypt password hash; checks user `isActive` and organization `isActive`; creates a `user_sessions` record with hashed refresh token, IP, and user agent; returns short-lived Access JWT (`15m`) + Refresh JWT (`7d`) with `sessionId` (`jti`).
2. **Access Control**: Every protected route verifies Access JWT signature, checks session validity if strict mode is enabled, loads user's effective permission set (`user_roles → role_permissions → permissions`), and enforces required permission(s).
3. **Token Rotation**: `/api/v1/auth/refresh` validates the refresh token hash against `user_sessions`, revokes/rotates the token hash, and issues a fresh pair. Reuse of a revoked token invalidates the session family.
4. **Password Reset**: Generates a cryptographically random 32-byte token, stores its SHA-256 hash + 1-hour expiry, and dispatches via an `EmailProvider` abstraction (console/log transport in dev, SMTP/SES in prod).

### 3.3 Document Security
- Files are validated by extension, declared MIME type, magic-byte signature (PDF `%PDF-`, DOCX `PK\x03\x04`, DOC `\xD0\xCF\x11\xE0`), and maximum file size (`MAX_FILE_SIZE_MB`).
- Storage keys are randomized UUID paths (`orgs/{orgId}/contracts/{contractId}/{versionUuid}_{sanitizedName}`) preventing path traversal or enumeration.
- Downloads stream through `/api/v1/documents/:id/download` after verifying JWT, organization ownership, and `documents:download` permission, recording an audit log entry.

---

## 4. Extensibility Architecture for Phases 2–7

| Future Phase | Architectural Hook Prepared in Phase 1 |
| :--- | :--- |
| **Phase 2 (Templates, Clauses, Intake)** | `contract_types` table and `contracts.source_type` / `request_id` readiness; `contract_custom_fields` EAV-lite + JSON metadata pattern. |
| **Phase 3 (Workflows, Redlining, Approvals)** | Status transition service (`ContractStatusService`) uses a declarative transition graph rather than hardcoded `if/else`, ready to delegate to `approval_instances`. |
| **Phase 4 (E-Signatures & Execution)** | `contract_documents` separates logical document records from immutable `contract_versions` with SHA-256 checksums for signature sealing. |
| **Phase 5 (Obligations & Renewals)** | Expiration reminder job (`ExpirationReminderJob`) uses configurable intervals in `organization_settings` and idempotent notification keys. |
| **Phase 6 (Analytics & Integrations)** | `DashboardService` aggregates via dedicated repository queries; `audit_logs` emits structured domain events ready for webhooks/SIEM. |
| **Phase 7 (AI Intelligence & NLP Search)** | `ContractRepository.findMany` abstracts search criteria into a `SearchQueryBuilder`, ready to incorporate PostgreSQL `tsvector` or vector embeddings (`pgvector`). |
