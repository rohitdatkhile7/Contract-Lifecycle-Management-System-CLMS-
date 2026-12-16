-- CreateEnum
CREATE TYPE "ContractRequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PROCESSING', 'ASSIGNED', 'IN_DRAFTING', 'COMPLETED', 'CANCELLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'REVIEW_READY', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "FormVersionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "FormFieldType" AS ENUM ('SHORT_TEXT', 'LONG_TEXT', 'NUMBER', 'CURRENCY', 'DATE', 'DROPDOWN', 'MULTI_SELECT', 'CHECKBOX', 'RADIO', 'EMAIL', 'PHONE', 'ADDRESS', 'COUNTERPARTY_SELECTOR', 'DEPARTMENT_SELECTOR', 'USER_SELECTOR', 'ATTACHMENT_UPLOAD');

-- CreateEnum
CREATE TYPE "ClauseStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'RETIRED');

-- CreateEnum
CREATE TYPE "ClauseRiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "WorkflowVersionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "WorkflowStepType" AS ENUM ('START', 'INTAKE_VALIDATION', 'ASSIGN_OWNER', 'DRAFTING_TASK', 'DATA_COLLECTION', 'DOCUMENT_GENERATION', 'MANUAL_REVIEW_PREP', 'CONDITIONAL_BRANCH', 'NOTIFICATION', 'END');

-- CreateEnum
CREATE TYPE "WorkflowAssignmentType" AS ENUM ('SPECIFIC_USER', 'ROLE', 'DEPARTMENT', 'CONTRACT_OWNER', 'REQUESTER', 'CONDITIONAL');

-- CreateEnum
CREATE TYPE "WorkflowInstanceStatus" AS ENUM ('RUNNING', 'WAITING_TASK', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "DocumentOutputFormat" AS ENUM ('DOCX', 'PDF');

-- CreateEnum
CREATE TYPE "GenerationJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'REQUEST_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'REQUEST_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE 'DRAFTING_STARTED';
ALTER TYPE "NotificationType" ADD VALUE 'TASK_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE 'TASK_DUE_SOON';
ALTER TYPE "NotificationType" ADD VALUE 'TASK_OVERDUE';
ALTER TYPE "NotificationType" ADD VALUE 'DOCUMENT_GENERATED';
ALTER TYPE "NotificationType" ADD VALUE 'DRAFT_VERSION_CREATED';
ALTER TYPE "NotificationType" ADD VALUE 'WORKFLOW_COMPLETED';

-- AlterTable
ALTER TABLE "contract_types" ADD COLUMN     "allowed_department_ids" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "allowed_role_ids" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "category" VARCHAR(80) NOT NULL DEFAULT 'COMMERCIAL',
ADD COLUMN     "default_clause_ids" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "default_form_id" UUID,
ADD COLUMN     "default_template_id" UUID,
ADD COLUMN     "default_workflow_id" UUID,
ADD COLUMN     "required_metadata_fields" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "request_forms" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "current_version_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "request_forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_form_versions" (
    "id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" "FormVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "logic_rules" JSONB NOT NULL DEFAULT '[]',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "request_form_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_form_fields" (
    "id" UUID NOT NULL,
    "form_version_id" UUID NOT NULL,
    "field_key" VARCHAR(80) NOT NULL,
    "label" VARCHAR(150) NOT NULL,
    "field_type" "FormFieldType" NOT NULL,
    "description" TEXT,
    "placeholder" VARCHAR(250),
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_read_only" BOOLEAN NOT NULL DEFAULT false,
    "default_value" TEXT,
    "validation_rules" JSONB NOT NULL DEFAULT '{}',
    "options" JSONB NOT NULL DEFAULT '[]',
    "visibility_rule" JSONB,
    "contract_mapping" VARCHAR(120),
    "variable_mapping" VARCHAR(120),
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_form_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_requests" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "request_number" VARCHAR(80) NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "description" TEXT,
    "contract_type_id" UUID NOT NULL,
    "form_version_id" UUID,
    "counterparty_id" UUID,
    "department_id" UUID,
    "requester_id" UUID NOT NULL,
    "assigned_owner_id" UUID,
    "contract_id" UUID,
    "status" "ContractRequestStatus" NOT NULL DEFAULT 'DRAFT',
    "priority" "ContractPriority" NOT NULL DEFAULT 'MEDIUM',
    "estimated_value" DECIMAL(18,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "target_date" TIMESTAMPTZ(6),
    "idempotency_key" VARCHAR(150),
    "rejection_reason" TEXT,
    "submitted_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contract_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_form_submissions" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "form_version_id" UUID NOT NULL,
    "values" JSONB NOT NULL DEFAULT '{}',
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_form_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_request_versions" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "change_note" VARCHAR(300),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_request_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_request_attachments" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "file_name" VARCHAR(300) NOT NULL,
    "mime_type" VARCHAR(150) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "storage_provider" VARCHAR(30) NOT NULL,
    "storage_key" VARCHAR(500) NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_request_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_templates" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "contract_type_id" UUID,
    "current_version_id" UUID,
    "created_by_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "document_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_template_versions" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "content_json" JSONB NOT NULL,
    "header_text" VARCHAR(300),
    "footer_text" VARCHAR(300),
    "clause_ids" JSONB NOT NULL DEFAULT '[]',
    "styling_config" JSONB NOT NULL DEFAULT '{}',
    "change_summary" VARCHAR(500),
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "document_template_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_fields" (
    "id" UUID NOT NULL,
    "template_version_id" UUID NOT NULL,
    "field_key" VARCHAR(100) NOT NULL,
    "label" VARCHAR(150) NOT NULL,
    "field_type" "FormFieldType" NOT NULL DEFAULT 'SHORT_TEXT',
    "variable_path" VARCHAR(150) NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "default_value" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "template_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_field_options" (
    "id" UUID NOT NULL,
    "template_field_id" UUID NOT NULL,
    "label" VARCHAR(150) NOT NULL,
    "value" VARCHAR(150) NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "template_field_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_conditions" (
    "id" UUID NOT NULL,
    "template_version_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "target_block_key" VARCHAR(120) NOT NULL,
    "rule_json" JSONB NOT NULL,
    "action" VARCHAR(40) NOT NULL DEFAULT 'SHOW',

    CONSTRAINT "template_conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clause_categories" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clause_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clause_library" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "parent_clause_id" UUID,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "clause_type" VARCHAR(60) NOT NULL DEFAULT 'STANDARD',
    "jurisdiction" VARCHAR(120),
    "language" VARCHAR(20) NOT NULL DEFAULT 'en',
    "risk_level" "ClauseRiskLevel" NOT NULL DEFAULT 'LOW',
    "applicable_contract_types" JSONB NOT NULL DEFAULT '[]',
    "owner_id" UUID NOT NULL,
    "status" "ClauseStatus" NOT NULL DEFAULT 'DRAFT',
    "current_version_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "clause_library_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clause_versions" (
    "id" UUID NOT NULL,
    "clause_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" "ClauseStatus" NOT NULL DEFAULT 'DRAFT',
    "content_text" TEXT NOT NULL,
    "content_json" JSONB,
    "change_summary" VARCHAR(500),
    "published_at" TIMESTAMPTZ(6),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clause_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_clause_instances" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "clause_id" UUID NOT NULL,
    "clause_version_id" UUID NOT NULL,
    "title_snapshot" VARCHAR(200) NOT NULL,
    "rendered_content" TEXT NOT NULL,
    "content_json" JSONB,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "inserted_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contract_clause_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_drafts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "current_version_id" UUID,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contract_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_draft_versions" (
    "id" UUID NOT NULL,
    "draft_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "template_version_id" UUID,
    "content_json" JSONB NOT NULL,
    "plain_text" TEXT NOT NULL DEFAULT '',
    "variable_values" JSONB NOT NULL DEFAULT '{}',
    "clause_snapshots" JSONB NOT NULL DEFAULT '[]',
    "header_text" VARCHAR(300),
    "footer_text" VARCHAR(300),
    "change_summary" VARCHAR(500),
    "author_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_draft_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_generation_jobs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "draft_id" UUID NOT NULL,
    "draft_version_id" UUID NOT NULL,
    "format" "DocumentOutputFormat" NOT NULL,
    "status" "GenerationJobStatus" NOT NULL DEFAULT 'PENDING',
    "error_message" TEXT,
    "requested_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "document_generation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_generation_records" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "contract_version_id" UUID,
    "format" "DocumentOutputFormat" NOT NULL,
    "file_name" VARCHAR(300) NOT NULL,
    "mime_type" VARCHAR(150) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "storage_provider" VARCHAR(30) NOT NULL,
    "storage_key" VARCHAR(500) NOT NULL,
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_generation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_definitions" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "current_version_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "workflow_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_versions" (
    "id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" "WorkflowVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "viewport" JSONB NOT NULL DEFAULT '{}',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "workflow_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_steps" (
    "id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "step_key" VARCHAR(80) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "step_type" "WorkflowStepType" NOT NULL,
    "instructions" TEXT,
    "assignment_type" "WorkflowAssignmentType" NOT NULL DEFAULT 'CONTRACT_OWNER',
    "assignment_config" JSONB NOT NULL DEFAULT '{}',
    "due_days" INTEGER,
    "config" JSONB NOT NULL DEFAULT '{}',
    "position_x" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "position_y" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "display_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "workflow_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_transitions" (
    "id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "source_step_id" UUID NOT NULL,
    "target_step_id" UUID NOT NULL,
    "label" VARCHAR(120),
    "priority" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "workflow_transitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_conditions" (
    "id" UUID NOT NULL,
    "transition_id" UUID NOT NULL,
    "rule_json" JSONB NOT NULL,

    CONSTRAINT "workflow_conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_instances" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "contract_id" UUID,
    "request_id" UUID,
    "current_step_id" UUID,
    "status" "WorkflowInstanceStatus" NOT NULL DEFAULT 'RUNNING',
    "context_data" JSONB NOT NULL DEFAULT '{}',
    "failure_reason" TEXT,
    "started_by_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "workflow_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_step_instances" (
    "id" UUID NOT NULL,
    "workflow_instance_id" UUID NOT NULL,
    "step_id" UUID NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    "output_data" JSONB NOT NULL DEFAULT '{}',
    "error_message" TEXT,
    "entered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "workflow_step_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_events" (
    "id" UUID NOT NULL,
    "workflow_instance_id" UUID NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_assignments" (
    "id" UUID NOT NULL,
    "workflow_instance_id" UUID NOT NULL,
    "step_key" VARCHAR(80) NOT NULL,
    "assigned_user_id" UUID,
    "assigned_role_id" UUID,
    "assigned_dept_id" UUID,
    "resolved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "description" TEXT,
    "contract_id" UUID,
    "request_id" UUID,
    "step_instance_id" UUID,
    "assigned_user_id" UUID,
    "assigned_role_id" UUID,
    "created_by_id" UUID NOT NULL,
    "priority" "ContractPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "due_date" TIMESTAMPTZ(6),
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "completion_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_history" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" VARCHAR(80) NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "request_forms_organization_id_is_active_idx" ON "request_forms"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "request_forms_organization_id_code_key" ON "request_forms"("organization_id", "code");

-- CreateIndex
CREATE INDEX "request_form_versions_form_id_status_idx" ON "request_form_versions"("form_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "request_form_versions_form_id_version_number_key" ON "request_form_versions"("form_id", "version_number");

-- CreateIndex
CREATE INDEX "request_form_fields_form_version_id_display_order_idx" ON "request_form_fields"("form_version_id", "display_order");

-- CreateIndex
CREATE UNIQUE INDEX "request_form_fields_form_version_id_field_key_key" ON "request_form_fields"("form_version_id", "field_key");

-- CreateIndex
CREATE UNIQUE INDEX "contract_requests_idempotency_key_key" ON "contract_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "contract_requests_organization_id_status_created_at_idx" ON "contract_requests"("organization_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "contract_requests_organization_id_requester_id_idx" ON "contract_requests"("organization_id", "requester_id");

-- CreateIndex
CREATE INDEX "contract_requests_organization_id_contract_type_id_idx" ON "contract_requests"("organization_id", "contract_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "contract_requests_organization_id_request_number_key" ON "contract_requests"("organization_id", "request_number");

-- CreateIndex
CREATE UNIQUE INDEX "request_form_submissions_request_id_key" ON "request_form_submissions"("request_id");

-- CreateIndex
CREATE UNIQUE INDEX "contract_request_versions_request_id_version_number_key" ON "contract_request_versions"("request_id", "version_number");

-- CreateIndex
CREATE INDEX "contract_request_attachments_request_id_idx" ON "contract_request_attachments"("request_id");

-- CreateIndex
CREATE INDEX "document_templates_organization_id_is_active_idx" ON "document_templates"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "document_templates_organization_id_code_key" ON "document_templates"("organization_id", "code");

-- CreateIndex
CREATE INDEX "document_template_versions_template_id_status_idx" ON "document_template_versions"("template_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "document_template_versions_template_id_version_number_key" ON "document_template_versions"("template_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "template_fields_template_version_id_field_key_key" ON "template_fields"("template_version_id", "field_key");

-- CreateIndex
CREATE UNIQUE INDEX "clause_categories_organization_id_code_key" ON "clause_categories"("organization_id", "code");

-- CreateIndex
CREATE INDEX "clause_library_organization_id_category_id_status_idx" ON "clause_library"("organization_id", "category_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "clause_library_organization_id_code_key" ON "clause_library"("organization_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "clause_versions_clause_id_version_number_key" ON "clause_versions"("clause_id", "version_number");

-- CreateIndex
CREATE INDEX "contract_clause_instances_contract_id_display_order_idx" ON "contract_clause_instances"("contract_id", "display_order");

-- CreateIndex
CREATE INDEX "contract_drafts_organization_id_contract_id_idx" ON "contract_drafts"("organization_id", "contract_id");

-- CreateIndex
CREATE UNIQUE INDEX "contract_drafts_contract_id_key" ON "contract_drafts"("contract_id");

-- CreateIndex
CREATE INDEX "contract_draft_versions_draft_id_created_at_idx" ON "contract_draft_versions"("draft_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "contract_draft_versions_draft_id_version_number_key" ON "contract_draft_versions"("draft_id", "version_number");

-- CreateIndex
CREATE INDEX "document_generation_jobs_organization_id_draft_id_idx" ON "document_generation_jobs"("organization_id", "draft_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_generation_records_contract_version_id_key" ON "document_generation_records"("contract_version_id");

-- CreateIndex
CREATE INDEX "document_generation_records_organization_id_created_at_idx" ON "document_generation_records"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "workflow_definitions_organization_id_is_active_idx" ON "workflow_definitions"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_definitions_organization_id_code_key" ON "workflow_definitions"("organization_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_versions_workflow_id_version_number_key" ON "workflow_versions"("workflow_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_steps_workflow_version_id_step_key_key" ON "workflow_steps"("workflow_version_id", "step_key");

-- CreateIndex
CREATE INDEX "workflow_transitions_workflow_version_id_idx" ON "workflow_transitions"("workflow_version_id");

-- CreateIndex
CREATE INDEX "workflow_instances_organization_id_status_idx" ON "workflow_instances"("organization_id", "status");

-- CreateIndex
CREATE INDEX "workflow_instances_contract_id_idx" ON "workflow_instances"("contract_id");

-- CreateIndex
CREATE INDEX "workflow_instances_request_id_idx" ON "workflow_instances"("request_id");

-- CreateIndex
CREATE INDEX "workflow_step_instances_workflow_instance_id_idx" ON "workflow_step_instances"("workflow_instance_id");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_events_idempotency_key_key" ON "workflow_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "workflow_events_workflow_instance_id_created_at_idx" ON "workflow_events"("workflow_instance_id", "created_at");

-- CreateIndex
CREATE INDEX "tasks_organization_id_assigned_user_id_status_idx" ON "tasks"("organization_id", "assigned_user_id", "status");

-- CreateIndex
CREATE INDEX "tasks_organization_id_status_due_date_idx" ON "tasks"("organization_id", "status", "due_date");

-- CreateIndex
CREATE INDEX "task_history_task_id_created_at_idx" ON "task_history"("task_id", "created_at");

-- AddForeignKey
ALTER TABLE "contract_types" ADD CONSTRAINT "contract_types_default_template_id_fkey" FOREIGN KEY ("default_template_id") REFERENCES "document_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_types" ADD CONSTRAINT "contract_types_default_form_id_fkey" FOREIGN KEY ("default_form_id") REFERENCES "request_forms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_types" ADD CONSTRAINT "contract_types_default_workflow_id_fkey" FOREIGN KEY ("default_workflow_id") REFERENCES "workflow_definitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_forms" ADD CONSTRAINT "request_forms_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_form_versions" ADD CONSTRAINT "request_form_versions_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "request_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_form_fields" ADD CONSTRAINT "request_form_fields_form_version_id_fkey" FOREIGN KEY ("form_version_id") REFERENCES "request_form_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_requests" ADD CONSTRAINT "contract_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_requests" ADD CONSTRAINT "contract_requests_contract_type_id_fkey" FOREIGN KEY ("contract_type_id") REFERENCES "contract_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_requests" ADD CONSTRAINT "contract_requests_form_version_id_fkey" FOREIGN KEY ("form_version_id") REFERENCES "request_form_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_requests" ADD CONSTRAINT "contract_requests_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_requests" ADD CONSTRAINT "contract_requests_assigned_owner_id_fkey" FOREIGN KEY ("assigned_owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_requests" ADD CONSTRAINT "contract_requests_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_form_submissions" ADD CONSTRAINT "request_form_submissions_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "contract_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_form_submissions" ADD CONSTRAINT "request_form_submissions_form_version_id_fkey" FOREIGN KEY ("form_version_id") REFERENCES "request_form_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_request_versions" ADD CONSTRAINT "contract_request_versions_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "contract_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_request_attachments" ADD CONSTRAINT "contract_request_attachments_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "contract_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_templates" ADD CONSTRAINT "document_templates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_templates" ADD CONSTRAINT "document_templates_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_template_versions" ADD CONSTRAINT "document_template_versions_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "document_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_fields" ADD CONSTRAINT "template_fields_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "document_template_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_field_options" ADD CONSTRAINT "template_field_options_template_field_id_fkey" FOREIGN KEY ("template_field_id") REFERENCES "template_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_conditions" ADD CONSTRAINT "template_conditions_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "document_template_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clause_categories" ADD CONSTRAINT "clause_categories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clause_library" ADD CONSTRAINT "clause_library_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clause_library" ADD CONSTRAINT "clause_library_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "clause_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clause_library" ADD CONSTRAINT "clause_library_parent_clause_id_fkey" FOREIGN KEY ("parent_clause_id") REFERENCES "clause_library"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clause_library" ADD CONSTRAINT "clause_library_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clause_versions" ADD CONSTRAINT "clause_versions_clause_id_fkey" FOREIGN KEY ("clause_id") REFERENCES "clause_library"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_clause_instances" ADD CONSTRAINT "contract_clause_instances_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_clause_instances" ADD CONSTRAINT "contract_clause_instances_clause_id_fkey" FOREIGN KEY ("clause_id") REFERENCES "clause_library"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_clause_instances" ADD CONSTRAINT "contract_clause_instances_clause_version_id_fkey" FOREIGN KEY ("clause_version_id") REFERENCES "clause_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_drafts" ADD CONSTRAINT "contract_drafts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_drafts" ADD CONSTRAINT "contract_drafts_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_draft_versions" ADD CONSTRAINT "contract_draft_versions_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "contract_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_draft_versions" ADD CONSTRAINT "contract_draft_versions_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "document_template_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_draft_versions" ADD CONSTRAINT "contract_draft_versions_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_generation_jobs" ADD CONSTRAINT "document_generation_jobs_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "contract_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_generation_records" ADD CONSTRAINT "document_generation_records_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "document_generation_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_generation_records" ADD CONSTRAINT "document_generation_records_contract_version_id_fkey" FOREIGN KEY ("contract_version_id") REFERENCES "contract_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_definitions" ADD CONSTRAINT "workflow_definitions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_versions" ADD CONSTRAINT "workflow_versions_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflow_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_steps" ADD CONSTRAINT "workflow_steps_workflow_version_id_fkey" FOREIGN KEY ("workflow_version_id") REFERENCES "workflow_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_workflow_version_id_fkey" FOREIGN KEY ("workflow_version_id") REFERENCES "workflow_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_source_step_id_fkey" FOREIGN KEY ("source_step_id") REFERENCES "workflow_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_target_step_id_fkey" FOREIGN KEY ("target_step_id") REFERENCES "workflow_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_conditions" ADD CONSTRAINT "workflow_conditions_transition_id_fkey" FOREIGN KEY ("transition_id") REFERENCES "workflow_transitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_instances" ADD CONSTRAINT "workflow_instances_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_instances" ADD CONSTRAINT "workflow_instances_workflow_version_id_fkey" FOREIGN KEY ("workflow_version_id") REFERENCES "workflow_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_instances" ADD CONSTRAINT "workflow_instances_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_instances" ADD CONSTRAINT "workflow_instances_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "contract_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_step_instances" ADD CONSTRAINT "workflow_step_instances_workflow_instance_id_fkey" FOREIGN KEY ("workflow_instance_id") REFERENCES "workflow_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_step_instances" ADD CONSTRAINT "workflow_step_instances_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "workflow_steps"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_events" ADD CONSTRAINT "workflow_events_workflow_instance_id_fkey" FOREIGN KEY ("workflow_instance_id") REFERENCES "workflow_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_assignments" ADD CONSTRAINT "workflow_assignments_workflow_instance_id_fkey" FOREIGN KEY ("workflow_instance_id") REFERENCES "workflow_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_step_instance_id_fkey" FOREIGN KEY ("step_instance_id") REFERENCES "workflow_step_instances"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_history" ADD CONSTRAINT "task_history_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

