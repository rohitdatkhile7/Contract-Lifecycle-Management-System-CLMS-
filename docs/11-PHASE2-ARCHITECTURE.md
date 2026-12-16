# Phase 2 Architecture: Contract Creation, Template Management & Workflow Automation

## 1. Incremental Integration with Phase 1
Phase 2 builds directly on the Phase 1 foundation without replacing or duplicating existing modules:
- **Tenant Isolation**: Every Phase 2 table (`contract_requests`, `request_forms`, `document_templates`, `clause_library`, `contract_drafts`, `workflow_definitions`, `workflow_instances`, `tasks`, etc.) includes a non-null `organization_id` foreign key and composite indexes.
- **RBAC Permissions**: Extends `backend/src/constants/permissions.ts` with granular Phase 2 permissions (`requests:*`, `forms:*`, `templates:*`, `clauses:*`, `drafts:*`, `workflows:*`, `tasks:*`) evaluated via the existing `requirePermissions` middleware.
- **Contract Repository**: Submitted `contract_requests` create or link to Phase 1 `contracts` records, and generated DOCX/PDF outputs are stored via the existing `StorageProvider` (`local` / `s3`) into Phase 1 `contract_documents` + `contract_versions` tables.
- **Notifications & Audit Logs**: Uses `notificationsService` and `auditLogService` inside transactional boundaries.

---

## 2. Core Phase 2 Subsystems & Design Patterns

### 2.1 Declarative Rule & Condition Engine (`RuleEvaluator`)
Used uniformly across **Dynamic Form Visibility**, **Template Conditional Blocks**, and **Workflow Conditional Branches**:
- Zero `eval()` or arbitrary JS execution.
- AST structure:
  ```json
  {
    "logic": "AND",
    "rules": [
      { "field": "contract_value", "operator": "gt", "value": 500000 },
      {
        "logic": "OR",
        "rules": [
          { "field": "contract_type", "operator": "eq", "value": "VENDOR" },
          { "field": "governing_law", "operator": "eq", "value": "International" }
        ]
      }
    ]
  }
  ```
- Supported operators: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, `in`, `not_in`, `is_empty`, `is_not_empty`.

### 2.2 Version Pinning & Immutability
- **Forms**: `request_forms` → `request_form_versions` (`DRAFT`, `PUBLISHED`, `ARCHIVED`). Submitted `contract_requests` pin `form_version_id`.
- **Templates**: `document_templates` → `document_template_versions` (`DRAFT`, `REVIEW_READY`, `PUBLISHED`, `ARCHIVED`). Editing a published template creates a new `DRAFT` version. Generated `contract_draft_versions` pin `template_version_id`.
- **Clauses**: `clause_library` → `clause_versions` (`DRAFT`, `PUBLISHED`, `RETIRED`). Inserting a clause creates an immutable `contract_clause_instances` snapshot containing `rendered_content`, `clause_id`, and `clause_version_id`.
- **Workflows**: `workflow_definitions` → `workflow_versions` (`DRAFT`, `PUBLISHED`, `ARCHIVED`). Running `workflow_instances` pin `workflow_version_id`.

### 2.3 Structured Document Model & DOCX/PDF Rendering Engine
- **Editor**: Tiptap v3 (ProseMirror JSON AST) supporting headings, paragraphs, bold/italic/underline, alignment, ordered/bullet lists, tables, page breaks, inline smart variables (`{{...}}`), and clause blocks.
- **Rendering Abstraction (`DocumentRenderer`)**:
  - `DocxRenderer` (`docx` library): converts structured ProseMirror AST + resolved variables + clause snapshots into OOXML `.docx` with document headers, footers, page numbers, styled tables, numbered clauses, and page breaks.
  - `PdfRenderer` (`pdfkit` library): converts the exact same structured model into multi-page `.pdf` with matching headers, footers, tables, typography, and page breaks.
  - Generation tracks `document_generation_jobs` & `document_generation_records`; failures record error metadata without creating corrupt versions.

### 2.4 Backend-Driven Workflow Execution Engine
- **10 Step Types**: `START`, `INTAKE_VALIDATION`, `ASSIGN_OWNER`, `DRAFTING_TASK`, `DATA_COLLECTION`, `DOCUMENT_GENERATION`, `MANUAL_REVIEW_PREP`, `CONDITIONAL_BRANCH`, `NOTIFICATION`, `END`.
- **Execution Guarantees**:
  - Structural validator checks single `START`, reachable `END`, valid branch targets, and non-empty assignments before publishing.
  - Idempotency keys on `workflow_events` prevent duplicate transitions or duplicate task generation.
  - Transactional updates persist `workflow_instances.current_step_id`, `workflow_step_instances`, `tasks`, and `task_history` atomically.
  - Automatic step types (`START`, `INTAKE_VALIDATION`, `ASSIGN_OWNER`, `CONDITIONAL_BRANCH`, `NOTIFICATION`, `DOCUMENT_GENERATION`) advance automatically; interactive step types (`DRAFTING_TASK`, `DATA_COLLECTION`, `MANUAL_REVIEW_PREP`) create `tasks` and pause until task completion triggers the next transition.
  - Designed with step-type extensibility for Phase 3 (`APPROVAL`, `NEGOTIATION`) and Phase 4 (`SIGNATURE`) without implementing those phases now.
