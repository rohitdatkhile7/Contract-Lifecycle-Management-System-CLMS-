# Phase 2 Testing, Fidelity Verification & Deployment Guide

## 1. Phase 2 Test Coverage (`backend/tests/phase2.integration.test.ts`)

| Scenario | Description | Verified Behavior |
| :--- | :--- | :--- |
| **Rule Engine** | Nested `AND`/`OR` rules | Safe declarative evaluation (`eq`, `neq`, `gt`, `lt`, `contains`, `in`, etc.) without `eval` |
| **DOCX Fidelity** | Multi-page OOXML rendering via `docx` | Inspected ZIP entries (`word/document.xml`, `word/header*.xml`, `word/footer*.xml`), verified tables (`<w:tbl>`), numbered lists (`<w:numPr>`), bold/italic (`<w:b/>`, `<w:i/>`), page breaks (`w:type="page"`), and resolved smart variables |
| **PDF Fidelity** | Multi-page PDF rendering via `pdfkit` | Verified `%PDF-` signature, >= 2 pages (`/Type /Page`), headers/footers, tables, and clause attachments |
| **1–3, 17** | Templates, Forms, Clauses + RBAC + Immutability | Published templates & clauses reject mutations (`400`); Viewer blocked from publishing (`403`) |
| **4–8, 18** | Contract Type Config, Intake Form Validation, Duplicate Guard, Workflow & Tasks | Conditional field validation enforced; duplicate submission blocked (`409`); repository `Contract` created in `DRAFT`; pinned workflow creates & assigns `Task` |
| **9–14** | Drafting Workspace, Clause Snapshots, DOCX/PDF Gen, Draft Versioning | Library clause updates do not mutate existing `contract_clause_instances`; variant replacement works; DOCX/PDF saved to Phase 1 `contract_documents`; draft v1 preserved when v2 saved |
| **15–16** | Workflow Completion & Tenant Isolation | Completing task advances workflow to `COMPLETED`; Org B receives `404` on Org A requests & drafts |

---

## 2. Deployment & Configuration Notes
- **Database Migration**: Run `npx prisma migrate deploy` to apply `0001_init_phase1` and `0002_phase2_creation_workflow` additively without data loss.
- **Seed Sync**: `npm run prisma:seed` is safe to re-run against existing Phase 1 databases—it syncs Phase 2 RBAC permissions to existing system roles and populates sample Clause Categories, Clauses, Intake Forms, Templates, and Workflows.
- **Object Storage**: Generated DOCX and PDF artifacts use the existing `StorageProvider` (`local` or `s3`). Ensure `STORAGE_DRIVER=s3` and bucket credentials are configured in production.
- **Background Sweeps**: `job-runner.ts` automatically runs both expiration reminder sweeps and overdue task detection (`tasksService.markOverdueSweep()`).
