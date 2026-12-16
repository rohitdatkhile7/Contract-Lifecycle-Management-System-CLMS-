# Project Folder Structure (Backend & Frontend)

## 1. Monorepo Root Layout
```text
d:\Contract Management\
├── docs/                           # Architecture, PRD, ER Diagram, API, RBAC, Testing & Deployment docs
├── backend/                        # Express + TypeScript + Prisma + PostgreSQL API
├── frontend/                       # React + TypeScript + Vite + Tailwind + RTK SPA
├── docker-compose.yml              # PostgreSQL 16 + MinIO (S3) + Backend + Frontend
├── .env.example                    # Root environment documentation
└── README.md                       # Project overview & quick start
```

---

## 2. Backend Folder Structure (`backend/`)
```text
backend/
├── prisma/
│   ├── schema.prisma               # PostgreSQL relational schema (Phase 1)
│   ├── migrations/                 # Versioned SQL migrations
│   └── seed.ts                     # Idempotent enterprise seed data
├── storage/                        # Local object storage fallback (gitignored)
├── src/
│   ├── config/
│   │   ├── env.ts                  # Zod-validated environment configuration
│   │   ├── logger.ts               # Structured Winston logger
│   │   ├── swagger.ts              # OpenAPI 3.0 specification setup
│   │   └── database.ts             # PrismaClient singleton + graceful shutdown
│   ├── constants/
│   │   ├── permissions.ts          # Canonical permission codes & default role mappings
│   │   └── contract-status.ts      # Extensible contract status transition graph
│   ├── middleware/
│   │   ├── auth.middleware.ts      # JWT verification & session check
│   │   ├── rbac.middleware.ts      # Permission guard (`requirePermissions`)
│   │   ├── tenant.middleware.ts    # Organization isolation & X-Organization-Id check
│   │   ├── validate.middleware.ts  # Zod body/query/params validation
│   │   ├── upload.middleware.ts    # Multer memory upload + magic-byte MIME validation
│   │   ├── rate-limit.middleware.ts# Auth & API rate limiters
│   │   └── error.middleware.ts     # Centralized AppError & Prisma error handler
│   ├── storage/
│   │   ├── storage.interface.ts    # StorageProvider contract (put, getStream, delete)
│   │   ├── local.storage.ts        # Local disk object storage provider
│   │   ├── s3.storage.ts           # AWS S3 / MinIO compatible provider
│   │   └── storage.factory.ts      # Selects provider by STORAGE_DRIVER env
│   ├── jobs/
│   │   ├── job-runner.ts           # Background job scheduler lifecycle
│   │   └── expiration-reminder.job.ts # Configurable 90/60/30/7-day expiration alerts
│   ├── utils/
│   │   ├── api-response.ts         # Standardized `{ success, data, meta, error }` helpers
│   │   ├── app-error.ts            # Typed HTTP error classes
│   │   ├── crypto.ts               # Password hashing, token hashing, SHA-256 checksums
│   │   ├── jwt.ts                  # Access & refresh token sign/verify
│   │   └── pagination.ts           # Pagination & sort parsing helpers
│   ├── modules/
│   │   ├── health/                 # Health & readiness endpoints
│   │   ├── auth/                   # Login, register org, refresh, logout, forgot/reset password
│   │   ├── organizations/          # Org profile, settings, switching readiness
│   │   ├── departments/            # Department CRUD
│   │   ├── roles/                  # Roles & permissions management
│   │   ├── users/                  # User directory, invite/create, profile, activity
│   │   ├── counterparties/         # Vendor/client directory & relationship history
│   │   ├── contract-types/         # Configurable contract categories
│   │   ├── contracts/              # Contract repository, status transitions, custom fields, search
│   │   ├── documents/              # Document upload, versioning, replacement, secure download
│   │   ├── dashboard/              # Database-driven KPIs, breakdowns, activity feed
│   │   ├── notifications/          # In-app notifications & preferences
│   │   └── audit-logs/             # Append-only audit service & query endpoints
│   ├── scripts/
│   │   └── dev-pg-server.ts        # Local PGlite PostgreSQL TCP server for zero-install dev/test
│   ├── app.ts                      # Express app assembly (middleware, routes, swagger, errors)
│   └── server.ts                   # HTTP bootstrap + background job start
├── tests/                          # Vitest unit & Supertest integration test suites
├── Dockerfile
├── package.json
└── tsconfig.json
```

---

## 3. Frontend Folder Structure (`frontend/`)
```text
frontend/
├── src/
│   ├── api/
│   │   ├── axiosClient.ts          # Axios instance with JWT Bearer & auto-refresh queue
│   │   ├── auth.api.ts             # Auth endpoints
│   │   ├── organizations.api.ts    # Org & settings endpoints
│   │   ├── departments.api.ts      # Department endpoints
│   │   ├── users.api.ts            # Users & roles endpoints
│   │   ├── counterparties.api.ts   # Counterparty directory endpoints
│   │   ├── contracts.api.ts        # Contract CRUD, search, custom fields, types
│   │   ├── documents.api.ts        # Upload, versions, download
│   │   ├── dashboard.api.ts        # Dashboard stats
│   │   ├── notifications.api.ts    # Notifications & preferences
│   │   └── audit.api.ts            # Audit logs
│   ├── store/
│   │   ├── index.ts                # Redux Toolkit store configuration
│   │   ├── hooks.ts                # Typed `useAppDispatch`, `useAppSelector`
│   │   └── slices/
│   │       ├── authSlice.ts        # User, org, permissions, tokens
│   │       ├── uiSlice.ts          # Sidebar state, toast queue, active org
│   │       └── notificationSlice.ts# Unread count & recent notifications
│   ├── types/                      # Shared TypeScript interfaces matching API DTOs
│   ├── components/
│   │   ├── ui/                     # Reusable primitives (Button, Input, Select, Badge, Modal, Drawer, Table, Skeleton, EmptyState, ConfirmDialog, ToastContainer)
│   │   ├── layout/                 # AppShell, Sidebar, TopHeader, GlobalSearch, NotificationDropdown, UserMenu, OrgSelector
│   │   └── auth/                   # ProtectedRoute, PermissionGate
│   ├── features/
│   │   ├── auth/                   # LoginPage, RegisterOrgPage, ForgotPasswordPage, ResetPasswordPage
│   │   ├── dashboard/              # DashboardPage (KPI cards, charts/bars, expiring soon, activity)
│   │   ├── contracts/              # ContractsListPage, ContractFormModal/Page, ContractDetailPage, DocumentsTab, CustomFieldsRenderer
│   │   ├── counterparties/         # CounterpartiesPage, CounterpartyDetailDrawer/Modal
│   │   ├── departments/            # DepartmentsPage
│   │   ├── users/                  # UsersPage, RolesPermissionsPage, UserProfilePage
│   │   ├── notifications/          # NotificationsPage
│   │   ├── audit-logs/             # AuditLogsPage
│   │   ├── settings/               # OrganizationSettingsPage
│   │   └── future/                 # Clean Phase 2/6 roadmap placeholder views (Contract Requests, Reports)
│   ├── router/
│   │   └── AppRouter.tsx           # Protected & public React Router routes
│   ├── utils/
│   │   ├── formatters.ts           # Currency, dates, file sizes, status badges
│   │   └── permissions.ts          # Frontend permission check helper
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css                   # Tailwind CSS v4 / v3 theme tokens & typography
├── Dockerfile
├── nginx.conf
├── package.json
└── tsconfig.json
```
