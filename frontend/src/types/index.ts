export type ContractStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'TERMINATED'
  | 'ARCHIVED';

export type ContractPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ConfidentialityLevel = 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED';
export type CounterpartyType = 'VENDOR' | 'CLIENT' | 'PARTNER' | 'OTHER';
export type CounterpartyStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
export type DocumentCategory =
  | 'MAIN_AGREEMENT'
  | 'AMENDMENT'
  | 'ADDENDUM'
  | 'ANNEX'
  | 'NDA'
  | 'SUPPORTING'
  | 'OTHER';
export type CustomFieldType = 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'SELECT';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrganizationSettings {
  id: string;
  organizationId: string;
  contractNumberPrefix: string;
  nextContractSequence: number;
  reminderIntervals: number[];
  maxFileSizeMb: number;
  allowedMimeTypes: string[];
  requireTwoFactor: boolean;
}

export interface Organization {
  id: string;
  name: string;
  legalName?: string | null;
  slug: string;
  logoUrl?: string | null;
  industry?: string | null;
  website?: string | null;
  taxId?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  timezone: string;
  defaultCurrency: string;
  settings?: OrganizationSettings | null;
  _count?: {
    users: number;
    departments: number;
    contracts: number;
    counterparties: number;
  };
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isActive: boolean;
  _count?: { users: number; contracts: number };
}

export interface Permission {
  id: string;
  code: string;
  module: string;
  description: string;
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: Permission[];
}

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  jobTitle?: string | null;
  phone?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  department?: { id: string; name: string; code: string } | null;
  roles: Array<{ id: string; name: string }>;
  permissions?: string[];
}

export interface Counterparty {
  id: string;
  name: string;
  type: CounterpartyType;
  status: CounterpartyStatus;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  taxId?: string | null;
  registrationNumber?: string | null;
  website?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { contracts: number };
  contracts?: Contract[];
  relationshipHistory?: AuditLogEntry[];
}

export interface ContractType {
  id: string;
  name: string;
  code: string;
  category?: string;
  description?: string | null;
  defaultTemplateId?: string | null;
  defaultFormId?: string | null;
  defaultWorkflowId?: string | null;
  defaultClauseIds?: string[];
  defaultTemplate?: { id: string; name: string; code: string; currentVersionId?: string | null } | null;
  defaultForm?: { id: string; name: string; code: string; currentVersionId?: string | null } | null;
  defaultWorkflow?: { id: string; name: string; code: string; currentVersionId?: string | null } | null;
  isSystem: boolean;
  isActive: boolean;
  _count?: { contracts: number; contractRequests?: number };
}

export interface ContractCustomField {
  id: string;
  fieldKey: string;
  label: string;
  fieldType: CustomFieldType;
  options?: string[] | null;
  isRequired: boolean;
  isActive: boolean;
  displayOrder: number;
}

export interface ContractVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: string;
  checksumSha256: string;
  changeSummary?: string | null;
  createdAt: string;
  createdBy: { id: string; firstName: string; lastName: string; email?: string };
}

export interface ContractDocument {
  id: string;
  contractId: string;
  title: string;
  category: DocumentCategory;
  description?: string | null;
  currentVersionId?: string | null;
  createdAt: string;
  updatedAt: string;
  uploadedBy: { id: string; firstName: string; lastName: string; email: string };
  versions: ContractVersion[];
}

export interface Contract {
  id: string;
  contractNumber: string;
  title: string;
  description?: string | null;
  status: ContractStatus;
  priority: ContractPriority;
  confidentiality: ConfidentialityLevel;
  contractValue?: string | number | null;
  currency: string;
  effectiveDate?: string | null;
  expirationDate?: string | null;
  signingDate?: string | null;
  autoRenew: boolean;
  tags: string[];
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  contractType: { id: string; name: string; code: string };
  department: { id: string; name: string; code: string };
  counterparty: Counterparty;
  owner: { id: string; firstName: string; lastName: string; email: string; jobTitle?: string | null };
  createdBy?: { id: string; firstName: string; lastName: string; email: string };
  customFieldValues?: Array<{
    id: string;
    fieldId: string;
    valueText: string | null;
    field: ContractCustomField;
  }>;
  documents?: ContractDocument[];
  _count?: { documents: number };
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  contractId?: string | null;
  contract?: {
    id: string;
    title: string;
    contractNumber: string;
    expirationDate?: string | null;
  } | null;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  actor?: { id: string; firstName: string; lastName: string; email: string } | null;
}

export interface DashboardOverview {
  currency: string;
  kpis: {
    totalContracts: number;
    activeContracts: number;
    draftContracts: number;
    underReviewContracts: number;
    approvedContracts: number;
    expiredContracts: number;
    terminatedContracts: number;
    archivedContracts: number;
    upcomingExpirations30: number;
    upcomingExpirations60: number;
    upcomingExpirations90: number;
    activeContractValue: number;
    totalContractValue: number;
  };
  statusDistribution: Array<{ status: ContractStatus; count: number; totalValue: number }>;
  byDepartment: Array<{ departmentId: string; name: string; code: string; count: number; totalValue: number }>;
  byCategory: Array<{ contractTypeId: string; name: string; code: string; count: number; totalValue: number }>;
  upcomingExpirations: Contract[];
  recentContracts: Contract[];
  recentActivities: AuditLogEntry[];
}


// ============================================================================
// PHASE 2 TYPES
// ============================================================================

export type ContractRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'ASSIGNED'
  | 'IN_DRAFTING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type FormVersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type FormFieldType =
  | 'SHORT_TEXT'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'CURRENCY'
  | 'DATE'
  | 'DROPDOWN'
  | 'MULTI_SELECT'
  | 'CHECKBOX'
  | 'RADIO'
  | 'EMAIL'
  | 'PHONE'
  | 'ADDRESS'
  | 'COUNTERPARTY_SELECTOR'
  | 'DEPARTMENT_SELECTOR'
  | 'USER_SELECTOR'
  | 'ATTACHMENT_UPLOAD';

export type TemplateStatus = 'DRAFT' | 'REVIEW_READY' | 'PUBLISHED' | 'ARCHIVED';
export type ClauseStatus = 'DRAFT' | 'PUBLISHED' | 'RETIRED';
export type ClauseRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type WorkflowVersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type WorkflowStepType =
  | 'START'
  | 'INTAKE_VALIDATION'
  | 'ASSIGN_OWNER'
  | 'DRAFTING_TASK'
  | 'DATA_COLLECTION'
  | 'DOCUMENT_GENERATION'
  | 'MANUAL_REVIEW_PREP'
  | 'CONDITIONAL_BRANCH'
  | 'NOTIFICATION'
  | 'END';
export type WorkflowAssignmentType =
  | 'SPECIFIC_USER'
  | 'ROLE'
  | 'DEPARTMENT'
  | 'CONTRACT_OWNER'
  | 'REQUESTER'
  | 'CONDITIONAL';
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'OVERDUE';

export interface RequestFormField {
  id?: string;
  fieldKey: string;
  label: string;
  fieldType: FormFieldType;
  description?: string | null;
  placeholder?: string | null;
  isRequired: boolean;
  isReadOnly: boolean;
  defaultValue?: string | null;
  validationRules: Record<string, any>;
  options: Array<{ label: string; value: string }>;
  visibilityRule?: any;
  contractMapping?: string | null;
  variableMapping?: string | null;
  displayOrder: number;
}

export interface RequestFormVersion {
  id: string;
  formId: string;
  versionNumber: number;
  status: FormVersionStatus;
  logicRules: any[];
  publishedAt?: string | null;
  fields: RequestFormField[];
}

export interface RequestForm {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  currentVersionId?: string | null;
  isActive: boolean;
  versions: RequestFormVersion[];
}

export interface ContractRequest {
  id: string;
  requestNumber: string;
  title: string;
  description?: string | null;
  status: ContractRequestStatus;
  priority: ContractPriority;
  estimatedValue?: string | number | null;
  currency: string;
  targetDate?: string | null;
  rejectionReason?: string | null;
  submittedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  contractType: ContractType & {
    defaultForm?: RequestForm | null;
    defaultTemplate?: { id: string; name: string; code: string; currentVersionId?: string | null } | null;
    defaultWorkflow?: { id: string; name: string; code: string; currentVersionId?: string | null } | null;
  };
  formVersion?: RequestFormVersion | null;
  submission?: { id: string; values: Record<string, any> } | null;
  requester: { id: string; firstName: string; lastName: string; email: string };
  assignedOwner?: { id: string; firstName: string; lastName: string; email: string } | null;
  contract?: { id: string; contractNumber: string; title: string; status: ContractStatus } | null;
  attachments?: Array<{ id: string; fileName: string; fileSize: number; mimeType: string; createdAt: string }>;
  versions?: Array<{ id: string; versionNumber: number; changeNote?: string; createdAt: string }>;
  workflowInstances?: WorkflowInstance[];
  timeline?: AuditLogEntry[];
  _count?: { attachments: number };
}

export interface SmartVariable {
  key: string;
  label: string;
  category: 'organization' | 'counterparty' | 'contract';
  valueType: string;
  sampleValue: string;
}

export interface DocumentTemplateVersion {
  id: string;
  templateId: string;
  versionNumber: number;
  status: TemplateStatus;
  contentJson: any;
  headerText?: string | null;
  footerText?: string | null;
  clauseIds: string[];
  stylingConfig: Record<string, any>;
  changeSummary?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  fields: any[];
  conditions: any[];
}

export interface DocumentTemplate {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  contractTypeId?: string | null;
  currentVersionId?: string | null;
  isActive: boolean;
  versions: DocumentTemplateVersion[];
}

export interface ClauseCategory {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  _count?: { clauses: number };
}

export interface ClauseVersion {
  id: string;
  clauseId: string;
  versionNumber: number;
  status: ClauseStatus;
  contentText: string;
  contentJson?: any;
  changeSummary?: string | null;
  publishedAt?: string | null;
  createdAt: string;
}

export interface ClauseItem {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  clauseType: string;
  jurisdiction?: string | null;
  language: string;
  riskLevel: ClauseRiskLevel;
  applicableContractTypes: string[];
  status: ClauseStatus;
  currentVersionId?: string | null;
  parentClauseId?: string | null;
  category: ClauseCategory;
  owner?: { id: string; firstName: string; lastName: string };
  variants?: Array<{ id: string; code: string; title: string; status: ClauseStatus; versions?: ClauseVersion[] }>;
  versions: ClauseVersion[];
}

export interface ContractClauseInstance {
  id: string;
  contractId: string;
  clauseId: string;
  clauseVersionId: string;
  titleSnapshot: string;
  renderedContent: string;
  displayOrder: number;
  clause: { id: string; code: string; title: string; parentClauseId?: string | null };
  clauseVersion: { id: string; versionNumber: number; status: ClauseStatus };
}

export interface ContractDraftVersion {
  id: string;
  versionNumber: number;
  templateVersionId?: string | null;
  contentJson: any;
  plainText: string;
  variableValues: Record<string, any>;
  clauseSnapshots: any[];
  headerText?: string | null;
  footerText?: string | null;
  changeSummary?: string | null;
  createdAt: string;
  author: { id: string; firstName: string; lastName: string; email: string };
  templateVersion?: { template: { id: string; name: string; code: string } } | null;
}

export interface ContractDraftWorkspace {
  contract: Contract;
  draft: {
    id: string;
    title: string;
    currentVersionId?: string | null;
    versions: ContractDraftVersion[];
    generationJobs: Array<{
      id: string;
      format: 'DOCX' | 'PDF';
      status: string;
      createdAt: string;
      records: Array<{
        id: string;
        format: 'DOCX' | 'PDF';
        fileName: string;
        fileSize: number;
        contractVersionId?: string | null;
        createdAt: string;
      }>;
    }>;
  } | null;
  clauseInstances: ContractClauseInstance[];
  defaultVariables: Record<string, string>;
}

export interface WorkflowStepDef {
  id?: string;
  stepKey: string;
  name: string;
  stepType: WorkflowStepType;
  instructions?: string | null;
  assignmentType: WorkflowAssignmentType;
  assignmentConfig: Record<string, any>;
  dueDays?: number | null;
  config: Record<string, any>;
  positionX: number;
  positionY: number;
  displayOrder: number;
}

export interface WorkflowTransitionDef {
  id?: string;
  sourceStep?: { id: string; stepKey: string; name: string };
  targetStep?: { id: string; stepKey: string; name: string };
  sourceStepKey?: string;
  targetStepKey?: string;
  label?: string | null;
  priority: number;
  conditions?: Array<{ id: string; ruleJson: any }>;
  conditionRule?: any;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  currentVersionId?: string | null;
  isActive: boolean;
  versions: Array<{
    id: string;
    versionNumber: number;
    status: WorkflowVersionStatus;
    viewport: any;
    publishedAt?: string | null;
    steps: WorkflowStepDef[];
    transitions: WorkflowTransitionDef[];
  }>;
  _count?: { defaultForTypes: number };
}

export interface WorkflowInstance {
  id: string;
  status: string;
  currentStepId?: string | null;
  failureReason?: string | null;
  startedAt: string;
  completedAt?: string | null;
  workflowVersion: {
    versionNumber: number;
    workflow: { id: string; name: string; code: string };
    steps: WorkflowStepDef[];
  };
  contract?: { id: string; contractNumber: string; title: string; status: ContractStatus } | null;
  request?: { id: string; requestNumber: string; title: string; status: ContractRequestStatus } | null;
  stepInstances: Array<{
    id: string;
    status: string;
    enteredAt: string;
    completedAt?: string | null;
    step: WorkflowStepDef;
  }>;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string | null;
  priority: ContractPriority;
  status: TaskStatus;
  dueDate?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  completionNote?: string | null;
  createdAt: string;
  contract?: { id: string; contractNumber: string; title: string; status: ContractStatus } | null;
  assignedUser?: { id: string; firstName: string; lastName: string; email: string } | null;
  stepInstance?: {
    step: { id: string; stepKey: string; name: string; stepType: WorkflowStepType };
    workflowInstance: { id: string; status: string };
  } | null;
  history: Array<{ id: string; action: string; details: any; createdAt: string }>;
}
