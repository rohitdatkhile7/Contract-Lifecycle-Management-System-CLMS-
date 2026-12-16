# Phase 2 Database ER Diagram (Incremental Extension)

```mermaid
erDiagram
    organizations ||--o{ contract_requests : "scopes"
    organizations ||--o{ request_forms : "configures"
    organizations ||--o{ document_templates : "owns"
    organizations ||--o{ clause_categories : "organizes"
    organizations ||--o{ clause_library : "maintains"
    organizations ||--o{ contract_drafts : "drafts"
    organizations ||--o{ workflow_definitions : "automates"
    organizations ||--o{ tasks : "assigns"

    contract_types ||--o| request_forms : "default_form"
    contract_types ||--o| document_templates : "default_template"
    contract_types ||--o| workflow_definitions : "default_workflow"
    contract_types ||--o{ contract_requests : "categorizes"

    request_forms ||--o{ request_form_versions : "versions"
    request_form_versions ||--o{ request_form_fields : "contains"
    request_form_versions ||--o{ request_form_submissions : "records"

    contract_requests ||--o{ contract_request_versions : "snapshots"
    contract_requests ||--o{ contract_request_attachments : "attaches"
    contract_requests ||--o| request_form_submissions : "captures"
    contract_requests }o--o| contracts : "creates_or_links"

    document_templates ||--o{ document_template_versions : "versions"
    document_template_versions ||--o{ template_fields : "declares"
    template_fields ||--o{ template_field_options : "offers"
    document_template_versions ||--o{ template_conditions : "applies"

    clause_categories ||--o{ clause_library : "groups"
    clause_library ||--o{ clause_versions : "versions"
    contracts ||--o{ contract_clause_instances : "snapshots"
    clause_versions ||--o{ contract_clause_instances : "sourced_from"

    contracts ||--o{ contract_drafts : "drafts"
    contract_drafts ||--o{ contract_draft_versions : "tracks_versions"
    document_template_versions ||--o{ contract_draft_versions : "generated_from"
    contract_drafts ||--o{ document_generation_jobs : "queues"
    document_generation_jobs ||--o{ document_generation_records : "outputs"
    contract_versions ||--o| document_generation_records : "publishes_to_repo"

    workflow_definitions ||--o{ workflow_versions : "versions"
    workflow_versions ||--o{ workflow_steps : "contains"
    workflow_versions ||--o{ workflow_transitions : "connects"
    workflow_transitions ||--o{ workflow_conditions : "guards"
    workflow_versions ||--o{ workflow_instances : "executes"
    workflow_instances ||--o{ workflow_step_instances : "tracks"
    workflow_instances ||--o{ workflow_events : "audits_idempotently"
    workflow_instances ||--o{ workflow_assignments : "resolves"
    contracts ||--o{ workflow_instances : "orchestrates"
    contract_requests ||--o{ workflow_instances : "initiated_by"

    workflow_step_instances ||--o{ tasks : "spawns"
    tasks ||--o{ task_history : "logs"
```
