# Phase 2 API Specification (`/api/v1`)

All endpoints enforce JWT authentication, `organization_id` tenant isolation, Zod validation, and RBAC permission guards.

## 1. Contract Type Configuration Extensions (`/api/v1/contract-types`)
- `PATCH /api/v1/contract-types/:id` — Configure default template, intake form, workflow, default clause IDs, required metadata fields, department restrictions, role access restrictions, and active status.

## 2. Dynamic Form Builder (`/api/v1/forms`)
- `GET /api/v1/forms` — List forms with latest/published versions.
- `POST /api/v1/forms` — Create form definition + initial v1 draft.
- `GET /api/v1/forms/:id` — Get form with versions, fields, and conditional rules.
- `PATCH /api/v1/forms/:id/versions/:versionId` — Update draft form fields, options, and grouped `AND`/`OR` visibility rules.
- `POST /api/v1/forms/:id/versions/:versionId/publish` — Validate and publish immutable form version (`PUBLISHED`).
- `POST /api/v1/forms/:id/versions` — Clone published version into a new `DRAFT` version.
- `POST /api/v1/forms/:id/versions/:versionId/preview-evaluate` — Server-side evaluation of visibility & validation rules against sample values.

## 3. Contract Requests & Intake (`/api/v1/requests`)
- `GET /api/v1/requests` — Search, filter (`status`, `contractTypeId`, `mine`), and paginate contract requests.
- `POST /api/v1/requests` — Create draft or submit request (supports `idempotencyKey` to prevent duplicate submissions).
- `GET /api/v1/requests/:id` — Request details, pinned form submission, attachments, contract link, workflow instance, and timeline.
- `PATCH /api/v1/requests/:id` — Update draft request.
- `POST /api/v1/requests/:id/submit` — Validate required dynamic form fields, create/link repository `Contract`, start pinned drafting workflow, notify owner.
- `POST /api/v1/requests/:id/cancel` — Cancel eligible request & active workflow.
- `POST /api/v1/requests/:id/reject` — Reject request with reason.
- `POST /api/v1/requests/:id/attachments` — Attach supporting document (stored via `StorageProvider`).
- `GET /api/v1/requests/:id/attachments/:attachmentId/download` — Authenticated download.

## 4. Document Template Management (`/api/v1/templates`)
- `GET /api/v1/templates` — List templates (filter by `status`, `contractTypeId`, `q`, `publishedOnly`).
- `POST /api/v1/templates` — Create template + initial draft version.
- `GET /api/v1/templates/:id` — Full template details & version history.
- `POST /api/v1/templates/:id/duplicate` — Duplicate template.
- `PATCH /api/v1/templates/:id/versions/:versionId` — Edit draft version (content JSON, smart fields, conditions, associated clauses, header/footer config).
- `POST /api/v1/templates/:id/versions` — Create new draft version from a published/archived version.
- `POST /api/v1/templates/:id/versions/:versionId/status` — Transition `DRAFT → REVIEW_READY → PUBLISHED → ARCHIVED`.
- `POST /api/v1/templates/:id/versions/:versionId/restore` — Restore eligible draft version as a new draft.
- `POST /api/v1/templates/:id/versions/:versionId/preview` — Render resolved preview HTML/text with sample or contract data.
- `GET /api/v1/templates/variables/catalog` — List canonical smart variable definitions (`{{organization.*}}`, `{{counterparty.*}}`, `{{contract.*}}`).

## 5. Centralized Clause Library (`/api/v1/clauses`)
- `GET /api/v1/clauses/categories` / `POST /api/v1/clauses/categories` — Manage clause categories.
- `GET /api/v1/clauses` — Search/filter clauses (`q`, `categoryId`, `status`, `riskLevel`, `jurisdiction`, `contractTypeId`).
- `POST /api/v1/clauses` — Create clause + initial version + variants/parent linkage.
- `GET /api/v1/clauses/:id` — Clause details + full version history + variants.
- `POST /api/v1/clauses/:id/duplicate` — Duplicate clause.
- `PATCH /api/v1/clauses/:id/versions/:versionId` — Edit draft clause version.
- `POST /api/v1/clauses/:id/versions` — Create new draft version.
- `POST /api/v1/clauses/:id/versions/:versionId/publish` — Publish approved clause version.
- `POST /api/v1/clauses/:id/retire` — Retire outdated clause.
- `GET /api/v1/clauses/:id/compare?v1=...&v2=...` — Compare two clause versions.

## 6. Contract Drafting Workspace, Clause Snapshots & Document Generation (`/api/v1/drafts`)
- `GET /api/v1/drafts/contract/:contractId` — Get or initialize drafting workspace for a contract (with clause snapshots & draft versions).
- `POST /api/v1/drafts/contract/:contractId/initialize` — Initialize draft from a published template version + resolved contract/request variables + default clauses.
- `PATCH /api/v1/drafts/:draftId` — Autosave / save draft content (creates new immutable `contract_draft_versions` on meaningful changes or explicit version checkpoint).
- `POST /api/v1/drafts/:draftId/versions/:versionId/restore` — Restore earlier draft version as a new version.
- `GET /api/v1/drafts/:draftId/compare?v1=...&v2=...` — Line/block comparison between two draft versions.
- `POST /api/v1/drafts/:draftId/clauses` — Insert clause into contract creating an immutable `contract_clause_instances` snapshot.
- `PATCH /api/v1/drafts/:draftId/clauses/:instanceId/replace` — Replace clause snapshot with another variant/version.
- `DELETE /api/v1/drafts/:draftId/clauses/:instanceId` — Remove clause instance.
- `POST /api/v1/drafts/:draftId/clauses/reorder` — Reorder contract clause instances.
- `POST /api/v1/drafts/:draftId/generate` — Generate `DOCX` and/or `PDF` (`saveToRepository: true` creates/updates Phase 1 `ContractDocument` + `ContractVersion`), tracking `document_generation_jobs` & `document_generation_records`.
- `GET /api/v1/drafts/generation-records/:recordId/download` — Download generated DOCX or PDF binary.

## 7. Visual Workflow Builder & Execution Engine (`/api/v1/workflows`)
- `GET /api/v1/workflows` — List workflow definitions & versions.
- `POST /api/v1/workflows` — Create workflow definition + initial draft version.
- `GET /api/v1/workflows/:id` — Get workflow with versions, steps, transitions, and conditions.
- `POST /api/v1/workflows/:id/duplicate` — Duplicate workflow.
- `PATCH /api/v1/workflows/:id/versions/:versionId` — Save visual canvas graph (nodes/steps, coordinates, configs, transitions, branch conditions).
- `POST /api/v1/workflows/:id/versions/:versionId/validate` — Structural graph validation.
- `POST /api/v1/workflows/:id/versions/:versionId/publish` — Validate & publish immutable workflow version.
- `POST /api/v1/workflows/:id/versions` — Create new draft version.
- `PATCH /api/v1/workflows/:id/active` — Activate/deactivate workflow definition.
- `GET /api/v1/workflows/instances` — List running/completed workflow instances.
- `GET /api/v1/workflows/instances/:instanceId` — Instance state, step instances, event log, and tasks.
- `POST /api/v1/workflows/instances/start` — Start pinned workflow instance for contract/request (idempotent).
- `POST /api/v1/workflows/instances/:instanceId/retry` — Retry failed step safely.
- `POST /api/v1/workflows/instances/:instanceId/cancel` — Cancel active workflow instance.

## 8. Tasks & Assignments (`/api/v1/tasks`)
- `GET /api/v1/tasks` — Query tasks (`scope=mine|team|all`, `status`, `priority`, `contractId`).
- `GET /api/v1/tasks/:id` — Task details & history.
- `POST /api/v1/tasks/:id/start` — Move `PENDING → IN_PROGRESS`.
- `POST /api/v1/tasks/:id/complete` — Complete task & advance backend workflow engine.
- `PATCH /api/v1/tasks/:id/reassign` — Reassign eligible task to another user.
- `POST /api/v1/tasks/mark-overdue` — Mark past-due tasks `OVERDUE` & send notifications (also executed by background job).
