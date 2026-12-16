import {
  ContractPriority,
  ContractRequestStatus,
  ContractStatus,
  ConfidentialityLevel,
  TaskStatus,
} from '../types';

export function formatCurrency(value: string | number | null | undefined, currency = 'USD'): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / (24 * 60 * 60 * 1000));
}

export const STATUS_STYLE: Record<
  ContractStatus,
  { label: string; dotColor: string; badgeClass: string }
> = {
  DRAFT: {
    label: 'Draft',
    dotColor: 'bg-zinc-400',
    badgeClass: 'bg-elevated text-secondary border-subtle',
  },
  PENDING_REVIEW: {
    label: 'Pending Review',
    dotColor: 'bg-warning',
    badgeClass: 'bg-warning-soft text-warning border-warning/25',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    dotColor: 'bg-info',
    badgeClass: 'bg-info-soft text-info border-info/25',
  },
  APPROVED: {
    label: 'Approved',
    dotColor: 'bg-accent-secondary',
    badgeClass: 'bg-accent-soft text-accent border-accent/25',
  },
  ACTIVE: {
    label: 'Active',
    dotColor: 'bg-success',
    badgeClass: 'bg-success-soft text-success border-success/25',
  },
  EXPIRED: {
    label: 'Expired',
    dotColor: 'bg-danger',
    badgeClass: 'bg-danger-soft text-danger border-danger/25',
  },
  TERMINATED: {
    label: 'Terminated',
    dotColor: 'bg-danger',
    badgeClass: 'bg-danger-soft text-danger border-danger/25',
  },
  ARCHIVED: {
    label: 'Archived',
    dotColor: 'bg-muted',
    badgeClass: 'bg-elevated text-muted border-subtle',
  },
};

export const PRIORITY_STYLE: Record<ContractPriority, string> = {
  LOW: 'bg-elevated text-secondary border-subtle',
  MEDIUM: 'bg-info-soft text-info border-info/25',
  HIGH: 'bg-warning-soft text-warning border-warning/25',
  CRITICAL: 'bg-danger-soft text-danger border-danger/25',
};

export const CONFIDENTIALITY_STYLE: Record<ConfidentialityLevel, string> = {
  PUBLIC: 'bg-success-soft text-success border-success/25',
  INTERNAL: 'bg-elevated text-secondary border-subtle',
  CONFIDENTIAL: 'bg-warning-soft text-warning border-warning/25',
  RESTRICTED: 'bg-danger-soft text-danger border-danger/25',
};

export const REQUEST_STATUS_STYLE: Record<ContractRequestStatus, string> = {
  DRAFT: 'bg-elevated text-secondary border-subtle',
  SUBMITTED: 'bg-info-soft text-info border-info/25',
  PROCESSING: 'bg-accent-soft text-accent border-accent/25',
  ASSIGNED: 'bg-warning-soft text-warning border-warning/25',
  IN_DRAFTING: 'bg-accent-soft text-accent border-accent/25',
  COMPLETED: 'bg-success-soft text-success border-success/25',
  CANCELLED: 'bg-elevated text-muted border-subtle',
  REJECTED: 'bg-danger-soft text-danger border-danger/25',
};

export const TASK_STATUS_STYLE: Record<TaskStatus, string> = {
  PENDING: 'bg-warning-soft text-warning border-warning/25',
  IN_PROGRESS: 'bg-info-soft text-info border-info/25',
  COMPLETED: 'bg-success-soft text-success border-success/25',
  CANCELLED: 'bg-elevated text-muted border-subtle',
  OVERDUE: 'bg-danger-soft text-danger border-danger/25',
};

export const ALLOWED_STATUS_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  DRAFT: ['PENDING_REVIEW', 'UNDER_REVIEW', 'ACTIVE', 'ARCHIVED'],
  PENDING_REVIEW: ['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'ARCHIVED'],
  UNDER_REVIEW: ['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'ARCHIVED'],
  APPROVED: ['ACTIVE', 'UNDER_REVIEW', 'TERMINATED', 'ARCHIVED'],
  ACTIVE: ['EXPIRED', 'TERMINATED', 'ARCHIVED'],
  EXPIRED: ['ACTIVE', 'ARCHIVED'],
  TERMINATED: ['ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};
