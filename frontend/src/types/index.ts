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
  description?: string | null;
  isSystem: boolean;
  isActive: boolean;
  _count?: { contracts: number };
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
